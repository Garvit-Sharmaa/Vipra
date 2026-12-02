import {
  Controller,
  Get,
  Put,
  Post,
  Patch,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { MembersService } from './members.service';
import {
  ProfileDraftDto,
  ProfileSubmitDto,
  PreferencesDto,
  DeactivationRequestDto,
} from './dto/member.dto';

@Controller('members')
@UseGuards(JwtAuthGuard)
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  /**
   * GET /api/v1/members/me
   * Loads own profile — member ID derived from session, never from client param
   */
  @Get('me')
  async getMyProfile(@CurrentUser() accountId: string) {
    return this.membersService.getMyProfile(accountId);
  }

  /**
   * PUT /api/v1/members/me/draft
   * Server-side draft save — no full profile cached on device
   */
  @Put('me/draft')
  @HttpCode(HttpStatus.OK)
  async saveDraft(
    @CurrentUser() accountId: string,
    @Body() dto: ProfileDraftDto,
  ) {
    return this.membersService.saveDraft(accountId, dto);
  }

  /**
   * POST /api/v1/members/me/submit
   * Idempotent submission — generates Member ID in single transaction
   */
  @Post('me/submit')
  @HttpCode(HttpStatus.CREATED)
  async submitProfile(
    @CurrentUser() accountId: string,
    @Body() dto: ProfileSubmitDto,
  ) {
    return this.membersService.submitProfile(accountId, dto);
  }

  /**
   * PATCH /api/v1/members/me
   * Update permitted fields — field-level allowlist enforced server-side
   */
  @Patch('me')
  async updateProfile(
    @CurrentUser() accountId: string,
    @Body() dto: ProfileDraftDto,
  ) {
    return this.membersService.updateProfile(accountId, dto);
  }

  /**
   * GET /api/v1/members/me/status-history
   * Member-safe status events only (no admin audit data)
   */
  @Get('me/status-history')
  async getStatusHistory(@CurrentUser() accountId: string) {
    return this.membersService.getStatusHistory(accountId);
  }

  /**
   * PUT /api/v1/members/me/preferences
   * Update language + communication preferences (logs consent events)
   */
  @Put('me/preferences')
  @HttpCode(HttpStatus.OK)
  async updatePreferences(
    @CurrentUser() accountId: string,
    @Body() dto: PreferencesDto,
  ) {
    return this.membersService.updatePreferences(accountId, dto);
  }

  /**
   * POST /api/v1/members/me/deactivation-request
   * Initiates deactivation review — actual deletion is admin-governed
   */
  @Post('me/deactivation-request')
  @HttpCode(HttpStatus.ACCEPTED)
  async requestDeactivation(
    @CurrentUser() accountId: string,
    @Body() dto: DeactivationRequestDto,
  ) {
    return this.membersService.requestDeactivation(accountId, dto);
  }
}
