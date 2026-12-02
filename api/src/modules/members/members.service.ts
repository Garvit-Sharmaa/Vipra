import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ProfileDraftDto,
  ProfileSubmitDto,
  PreferencesDto,
  DeactivationRequestDto,
} from './dto/member.dto';

@Injectable()
export class MembersService {
  private readonly logger = new Logger(MembersService.name);

  constructor(private readonly prisma: PrismaService) {}

  // ─── Get Own Profile ──────────────────────────────────────────────────────

  async getMyProfile(accountId: string) {
    const member = await this.findMemberByAccount(accountId);
    const account = await this.prisma.account.findUniqueOrThrow({
      where: { id: accountId },
    });

    return this.buildProfileResponse(member, account.phoneNumber, account.countryCode);
  }

  // ─── Save Draft ───────────────────────────────────────────────────────────

  async saveDraft(accountId: string, dto: ProfileDraftDto) {
    const member = await this.findMemberByAccount(accountId);

    if (member.profileStatus === 'VERIFIED') {
      throw new ForbiddenException({
        errorCode: 'PROFILE_LOCKED',
        message: 'Your profile is verified and cannot be saved as draft.',
        correlationId: uuidv4(),
      });
    }

    const updateData = this.mapDtoToMemberData(dto);

    // Handle organization memberships separately
    if (dto.community?.organizations !== undefined) {
      await this.updateOrganizations(member.id, dto.community.organizations || []);
    }

    const updated = await this.prisma.member.update({
      where: { id: member.id },
      data: updateData,
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: accountId,
        action: 'DRAFT_SAVED',
        targetType: 'MEMBER',
        targetId: member.id,
        correlationId: uuidv4(),
      },
    });

    return { savedAt: updated.updatedAt };
  }

  // ─── Submit Profile ───────────────────────────────────────────────────────

  async submitProfile(accountId: string, dto: ProfileSubmitDto) {
    const member = await this.findMemberByAccount(accountId);

    // Idempotency — if already submitted (or further), return existing response
    if (member.profileStatus !== 'DRAFT' && member.profileStatus !== 'NEEDS_UPDATE') {
      if (member.memberId) {
        return {
          memberId: member.memberId,
          profileStatus: member.profileStatus,
          submittedAt: member.submittedAt,
          message: `Your profile has already been submitted. Your VIPRA Member ID is ${member.memberId}.`,
        };
      }
    }

    // Validate consent
    if (!dto.consentGiven) {
      throw new BadRequestException({
        errorCode: 'CONSENT_REQUIRED',
        message: 'You must accept the privacy notice to submit your profile.',
        correlationId: uuidv4(),
      });
    }

    // Validate required fields
    this.validateRequiredFields(dto, member);

    // Generate Member ID + submit in a transaction
    const result = await this.prisma.$transaction(async (tx) => {
      // Generate Member ID using a sequence row
      const seqRow = await tx.memberIdSequence.create({ data: {} });
      const memberId = this.formatMemberId(seqRow.id);

      const updateData = this.mapDtoToMemberData(dto);

      const updatedMember = await tx.member.update({
        where: { id: member.id },
        data: {
          ...updateData,
          memberId,
          profileStatus: 'SUBMITTED',
          submittedAt: new Date(),
          preferredLanguage: dto.vipraConnection?.preferredLanguage ?? member.preferredLanguage,
        },
      });

      // Record profile storage consent
      await tx.consentRecord.create({
        data: {
          memberId: member.id,
          purpose: 'PROFILE_STORAGE',
          noticeVersion: dto.consentVersion,
          choice: dto.consentGiven,
          captureSource: 'MOBILE_APP',
        },
      });

      // Record communication consents if provided
      if (dto.communicationConsent) {
        const channels = ['sms', 'email', 'whatsapp'] as const;
        for (const channel of channels) {
          const choice = dto.communicationConsent[channel];
          if (choice !== undefined) {
            await tx.consentRecord.create({
              data: {
                memberId: member.id,
                purpose: 'COMMUNICATION',
                noticeVersion: dto.consentVersion,
                channel: channel.toUpperCase(),
                choice,
                captureSource: 'MOBILE_APP',
              },
            });

            await tx.communicationPreference.upsert({
              where: { memberId_channel: { memberId: member.id, channel: channel.toUpperCase() } },
              create: { memberId: member.id, channel: channel.toUpperCase(), optedIn: choice },
              update: { optedIn: choice },
            });
          }
        }
      }

      // Status history
      await tx.profileStatusHistory.create({
        data: {
          memberId: member.id,
          fromStatus: member.profileStatus as any,
          toStatus: 'SUBMITTED',
          actorId: accountId,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: accountId,
          action: 'PROFILE_SUBMITTED',
          targetType: 'MEMBER',
          targetId: member.id,
          correlationId: uuidv4(),
          metadata: { memberId },
        },
      });

      return updatedMember;
    });

    return {
      memberId: result.memberId,
      profileStatus: result.profileStatus,
      submittedAt: result.submittedAt,
      message: `Your profile has been submitted for review. Your VIPRA Member ID is ${result.memberId}.`,
    };
  }

  // ─── Update Profile (permitted fields only) ──────────────────────────────

  async updateProfile(accountId: string, dto: ProfileDraftDto) {
    const member = await this.findMemberByAccount(accountId);

    if (member.profileStatus === 'SUBMITTED') {
      throw new ForbiddenException({
        errorCode: 'PROFILE_UNDER_REVIEW',
        message: 'Your profile is under review and cannot be edited right now.',
        correlationId: uuidv4(),
      });
    }

    return this.saveDraft(accountId, dto);
  }

  // ─── Status History ───────────────────────────────────────────────────────

  async getStatusHistory(accountId: string) {
    const member = await this.findMemberByAccount(accountId);

    // Return only member-safe entries (no admin-internal audit data)
    const entries = await this.prisma.profileStatusHistory.findMany({
      where: { memberId: member.id },
      orderBy: { changedAt: 'desc' },
      select: {
        toStatus: true,
        changedAt: true,
        reason: true, // verifier reason (e.g., "Please provide a clearer photo")
      },
    });

    return { entries };
  }

  // ─── Preferences ─────────────────────────────────────────────────────────

  async updatePreferences(accountId: string, dto: PreferencesDto) {
    const member = await this.findMemberByAccount(accountId);

    const updateData: any = {};
    if (dto.preferredLanguage) updateData.preferredLanguage = dto.preferredLanguage;
    if (dto.willingnessToContribute !== undefined)
      updateData.willingnessToContribute = dto.willingnessToContribute;

    await this.prisma.member.update({
      where: { id: member.id },
      data: updateData,
    });

    // Update communication preferences + log consent events
    if (dto.communicationOptIns) {
      const channels = ['sms', 'email', 'whatsapp'] as const;
      for (const channel of channels) {
        const choice = dto.communicationOptIns[channel];
        if (choice !== undefined) {
          await this.prisma.communicationPreference.upsert({
            where: { memberId_channel: { memberId: member.id, channel: channel.toUpperCase() } },
            create: { memberId: member.id, channel: channel.toUpperCase(), optedIn: choice },
            update: { optedIn: choice },
          });

          await this.prisma.consentRecord.create({
            data: {
              memberId: member.id,
              purpose: 'COMMUNICATION',
              noticeVersion: '1.0', // TODO: get from config
              channel: channel.toUpperCase(),
              choice,
              captureSource: 'MOBILE_APP',
            },
          });
        }
      }
    }
  }

  // ─── Deactivation Request ────────────────────────────────────────────────

  async requestDeactivation(accountId: string, dto: DeactivationRequestDto) {
    if (!dto.confirmedUnderstanding) {
      throw new BadRequestException({
        errorCode: 'CONFIRMATION_REQUIRED',
        message: 'Please confirm that you understand the effects of deactivation.',
        correlationId: uuidv4(),
      });
    }

    await this.prisma.account.update({
      where: { id: accountId },
      data: { status: 'DEACTIVATION_REQUESTED' },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: accountId,
        action: 'DEACTIVATION_REQUESTED',
        targetType: 'ACCOUNT',
        targetId: accountId,
        correlationId: uuidv4(),
        metadata: { reason: dto.reason ? '[PROVIDED]' : null }, // never log reason text
      },
    });
  }

  // ─── Attribution ──────────────────────────────────────────────────────────

  async resolveAttribution(accountId: string, campaignCode: string, source?: string) {
    const member = await this.findMemberByAccount(accountId);

    // Validate campaign against server records (untrusted client input)
    const campaign = await this.prisma.campaign.findFirst({
      where: {
        code: campaignCode,
        isActive: true,
        OR: [
          { startsAt: null },
          { startsAt: { lte: new Date() } },
        ],
        AND: [
          {
            OR: [
              { endsAt: null },
              { endsAt: { gte: new Date() } },
            ],
          },
        ],
      },
    });

    if (!campaign) {
      throw new BadRequestException({
        errorCode: 'INVALID_CAMPAIGN_CODE',
        message: 'This invitation link is not valid or has expired.',
        correlationId: uuidv4(),
      });
    }

    await this.prisma.registrationAttribution.upsert({
      where: {
        // Using a composite that doesn't exist — this will always insert for idempotency
        id: uuidv4(),
      } as any,
      create: {
        memberId: member.id,
        campaignId: campaign.id,
        source,
      },
      update: {},
    });
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private async findMemberByAccount(accountId: string) {
    const member = await this.prisma.member.findUnique({
      where: { accountId },
      include: {
        organizations: { include: { organization: true } },
        communicationPrefs: true,
      },
    });
    if (!member) throw new NotFoundException({ errorCode: 'MEMBER_NOT_FOUND', correlationId: uuidv4() });
    return member;
  }

  private mapDtoToMemberData(dto: ProfileDraftDto): any {
    const data: any = {};

    if (dto.identity) {
      if (dto.identity.fullName !== undefined) data.fullName = dto.identity.fullName;
      if (dto.identity.email !== undefined) data.email = dto.identity.email;
      if (dto.identity.whatsappNumber !== undefined) data.whatsappNumber = dto.identity.whatsappNumber;
    }

    if (dto.location) {
      if (dto.location.cityId !== undefined) data.cityId = dto.location.cityId;
      if (dto.location.districtId !== undefined) data.districtId = dto.location.districtId;
      if (dto.location.stateId !== undefined) data.stateId = dto.location.stateId;
      if (dto.location.countryId !== undefined) data.countryId = dto.location.countryId;
      if (dto.location.nativePlace !== undefined) data.nativePlace = dto.location.nativePlace;
    }

    if (dto.demographics) {
      if (dto.demographics.gender !== undefined) data.gender = dto.demographics.gender;
      if (dto.demographics.dateOfBirth !== undefined)
        data.dateOfBirth = new Date(dto.demographics.dateOfBirth);
      if (dto.demographics.ageGroup !== undefined) data.ageGroup = dto.demographics.ageGroup;
    }

    if (dto.community) {
      if (dto.community.communityId !== undefined) data.communityId = dto.community.communityId;
      if (dto.community.subCommunityId !== undefined) data.subCommunityId = dto.community.subCommunityId;
    }

    if (dto.education) {
      if (dto.education.qualificationId !== undefined) data.qualificationId = dto.education.qualificationId;
      if (dto.education.fieldOfStudy !== undefined) data.fieldOfStudy = dto.education.fieldOfStudy;
    }

    if (dto.professional) {
      if (dto.professional.professionId !== undefined) data.professionId = dto.professional.professionId;
      if (dto.professional.designation !== undefined) data.designation = dto.professional.designation;
      if (dto.professional.company !== undefined) data.company = dto.professional.company;
      if (dto.professional.industryId !== undefined) data.industryId = dto.professional.industryId;
      if (dto.professional.workStatus !== undefined) data.workStatus = dto.professional.workStatus;
    }

    if (dto.experience) {
      if (dto.experience.yearsOfExperience !== undefined)
        data.yearsOfExperience = dto.experience.yearsOfExperience;
      if (dto.experience.skills !== undefined) data.skills = dto.experience.skills;
    }

    if (dto.onlineProfile) {
      if (dto.onlineProfile.linkedInUrl !== undefined) data.linkedInUrl = dto.onlineProfile.linkedInUrl;
      if (dto.onlineProfile.websiteUrl !== undefined) data.websiteUrl = dto.onlineProfile.websiteUrl;
    }

    if (dto.vipraConnection) {
      if (dto.vipraConnection.preferredLanguage !== undefined)
        data.preferredLanguage = dto.vipraConnection.preferredLanguage;
      if (dto.vipraConnection.willingnessToContribute !== undefined)
        data.willingnessToContribute = dto.vipraConnection.willingnessToContribute;
    }

    return data;
  }

  private async updateOrganizations(memberId: string, orgs: any[]) {
    // Replace all current organizations (simple Phase 1 approach)
    await this.prisma.organizationMembership.deleteMany({ where: { memberId, leftAt: null } });
    if (orgs.length > 0) {
      await this.prisma.organizationMembership.createMany({
        data: orgs.map((o) => ({
          memberId,
          organizationId: o.organizationId,
          role: o.role,
          isOfficeBearer: o.isOfficeBearer ?? false,
        })),
      });
    }
  }

  private validateRequiredFields(dto: ProfileSubmitDto, existingMember: any) {
    const errors: { field: string; message: string }[] = [];

    const fullName = dto.identity?.fullName ?? existingMember.fullName;
    if (!fullName) errors.push({ field: 'identity.fullName', message: 'Full name is required' });

    const stateId = dto.location?.stateId ?? existingMember.stateId;
    if (!stateId) errors.push({ field: 'location.stateId', message: 'State is required' });

    const countryId = dto.location?.countryId ?? existingMember.countryId;
    if (!countryId) errors.push({ field: 'location.countryId', message: 'Country is required' });

    const cityId = dto.location?.cityId ?? existingMember.cityId;
    if (!cityId) errors.push({ field: 'location.cityId', message: 'City is required' });

    const professionId = dto.professional?.professionId ?? existingMember.professionId;
    if (!professionId) errors.push({ field: 'professional.professionId', message: 'Profession is required' });

    const workStatus = dto.professional?.workStatus ?? existingMember.workStatus;
    if (!workStatus) errors.push({ field: 'professional.workStatus', message: 'Work status is required' });

    if (errors.length > 0) {
      throw new BadRequestException({
        errorCode: 'REQUIRED_FIELDS_MISSING',
        message: 'Please complete all required fields before submitting.',
        correlationId: uuidv4(),
        fieldErrors: errors,
      });
    }
  }

  private formatMemberId(sequenceId: number): string {
    const prefix = process.env.MEMBER_ID_PREFIX || 'VGF';
    const padding = parseInt(process.env.MEMBER_ID_PADDING || '6');
    return `${prefix}${String(sequenceId).padStart(padding, '0')}`;
  }

  private buildProfileResponse(member: any, phoneNumber: string, countryCode: string) {
    return {
      memberId: member.memberId,
      profileStatus: member.profileStatus,
      accountStatus: 'ACTIVE',
      identity: {
        fullName: member.fullName,
        mobile: countryCode + phoneNumber, // verified mobile from account
        whatsappNumber: member.whatsappNumber,
        email: member.email,
      },
      location: {
        cityId: member.cityId,
        districtId: member.districtId,
        stateId: member.stateId,
        countryId: member.countryId,
        nativePlace: member.nativePlace,
      },
      demographics: {
        gender: member.gender,
        dateOfBirth: member.dateOfBirth,
        ageGroup: member.ageGroup,
      },
      community: {
        communityId: member.communityId,
        subCommunityId: member.subCommunityId,
        organizations: member.organizations?.map((o: any) => ({
          organizationId: o.organizationId,
          organizationName: o.organization?.name,
          role: o.role,
          isOfficeBearer: o.isOfficeBearer,
        })),
      },
      education: {
        qualificationId: member.qualificationId,
        fieldOfStudy: member.fieldOfStudy,
      },
      professional: {
        professionId: member.professionId,
        designation: member.designation,
        company: member.company,
        industryId: member.industryId,
        workStatus: member.workStatus,
      },
      experience: {
        yearsOfExperience: member.yearsOfExperience,
        skills: member.skills,
      },
      onlineProfile: {
        linkedInUrl: member.linkedInUrl,
        websiteUrl: member.websiteUrl,
      },
      vipraConnection: {
        preferredLanguage: member.preferredLanguage,
        willingnessToContribute: member.willingnessToContribute,
        communicationOptIns: member.communicationPrefs?.reduce(
          (acc: any, pref: any) => ({ ...acc, [pref.channel.toLowerCase()]: pref.optedIn }),
          {},
        ),
      },
      createdAt: member.createdAt,
      updatedAt: member.updatedAt,
    };
  }
}
