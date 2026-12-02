import {
  IsString,
  IsEmail,
  IsOptional,
  IsEnum,
  IsUrl,
  IsBoolean,
  IsInt,
  IsArray,
  IsUUID,
  Min,
  Max,
  MaxLength,
  ArrayMaxSize,
  IsISO8601,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

enum Gender {
  MALE = 'MALE',
  FEMALE = 'FEMALE',
  OTHER = 'OTHER',
  PREFER_NOT_TO_SAY = 'PREFER_NOT_TO_SAY',
}

enum WorkStatus {
  EMPLOYEE = 'EMPLOYEE',
  BUSINESS_OWNER = 'BUSINESS_OWNER',
  SELF_EMPLOYED = 'SELF_EMPLOYED',
  STUDENT = 'STUDENT',
  RETIRED = 'RETIRED',
  OTHER = 'OTHER',
}

export class IdentityFieldsDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  fullName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  whatsappNumber?: string;

  @IsOptional()
  @IsEmail()
  email?: string;
}

export class LocationFieldsDto {
  @IsOptional()
  @IsUUID()
  cityId?: string;

  @IsOptional()
  @IsUUID()
  districtId?: string;

  @IsOptional()
  @IsUUID()
  stateId?: string;

  @IsOptional()
  @IsUUID()
  countryId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  nativePlace?: string;
}

export class DemographicsFieldsDto {
  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;

  @IsOptional()
  @IsISO8601({ strict: true })
  dateOfBirth?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  ageGroup?: string;
}

export class OrganizationAssociationDto {
  @IsUUID()
  organizationId: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  role?: string;

  @IsOptional()
  @IsBoolean()
  isOfficeBearer?: boolean;
}

export class CommunityFieldsDto {
  @IsOptional()
  @IsUUID()
  communityId?: string;

  @IsOptional()
  @IsUUID()
  subCommunityId?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OrganizationAssociationDto)
  @ArrayMaxSize(10)
  organizations?: OrganizationAssociationDto[];
}

export class EducationFieldsDto {
  @IsOptional()
  @IsUUID()
  qualificationId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  fieldOfStudy?: string;
}

export class ProfessionalFieldsDto {
  @IsOptional()
  @IsUUID()
  professionId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  designation?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  company?: string;

  @IsOptional()
  @IsUUID()
  industryId?: string;

  @IsOptional()
  @IsEnum(WorkStatus)
  workStatus?: WorkStatus;
}

export class ExperienceFieldsDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(60)
  yearsOfExperience?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ArrayMaxSize(20)
  skills?: string[];
}

export class OnlineProfileFieldsDto {
  @IsOptional()
  @IsUrl()
  @MaxLength(500)
  linkedInUrl?: string;

  @IsOptional()
  @IsUrl()
  @MaxLength(500)
  websiteUrl?: string;
}

export class VipraConnectionFieldsDto {
  @IsOptional()
  @IsString()
  @MaxLength(10)
  preferredLanguage?: string;

  @IsOptional()
  @IsBoolean()
  willingnessToContribute?: boolean;
}

export class ProfileDraftDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => IdentityFieldsDto)
  identity?: IdentityFieldsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => LocationFieldsDto)
  location?: LocationFieldsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => DemographicsFieldsDto)
  demographics?: DemographicsFieldsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => CommunityFieldsDto)
  community?: CommunityFieldsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => EducationFieldsDto)
  education?: EducationFieldsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => ProfessionalFieldsDto)
  professional?: ProfessionalFieldsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => ExperienceFieldsDto)
  experience?: ExperienceFieldsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => OnlineProfileFieldsDto)
  onlineProfile?: OnlineProfileFieldsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => VipraConnectionFieldsDto)
  vipraConnection?: VipraConnectionFieldsDto;
}

export class CommunicationConsentDto {
  @IsOptional()
  @IsBoolean()
  sms?: boolean;

  @IsOptional()
  @IsBoolean()
  email?: boolean;

  @IsOptional()
  @IsBoolean()
  whatsapp?: boolean;
}

export class ProfileSubmitDto extends ProfileDraftDto {
  @IsString()
  consentVersion: string;

  @IsBoolean()
  consentGiven: boolean;

  @IsOptional()
  @ValidateNested()
  @Type(() => CommunicationConsentDto)
  communicationConsent?: CommunicationConsentDto;

  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}

export class PreferencesDto {
  @IsOptional()
  @IsString()
  @MaxLength(10)
  preferredLanguage?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => CommunicationConsentDto)
  communicationOptIns?: CommunicationConsentDto;

  @IsOptional()
  @IsBoolean()
  willingnessToContribute?: boolean;
}

export class DeactivationRequestDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;

  @IsBoolean()
  confirmedUnderstanding: boolean;
}
