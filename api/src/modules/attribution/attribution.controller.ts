import { Controller, Post, Body, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { IsString, IsOptional, MaxLength } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { MembersService } from '../members/members.service';

class AttributionRequestDto {
  @IsString()
  @MaxLength(100)
  campaignCode: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  source?: string;
}

/**
 * Registration Attribution Controller
 * Handles QR/deep-link campaign code resolution.
 * Campaign codes are ALWAYS validated server-side — never trusted from the client.
 */
@Controller('registration-attribution')
@UseGuards(JwtAuthGuard)
export class AttributionController {
  constructor(private readonly membersService: MembersService) {}

  /**
   * POST /api/v1/registration-attribution
   * Resolves and stores campaign attribution — validates code against server records.
   */
  @Post()
  @HttpCode(HttpStatus.OK)
  async resolveAttribution(
    @CurrentUser() accountId: string,
    @Body() dto: AttributionRequestDto,
  ) {
    await this.membersService.resolveAttribution(accountId, dto.campaignCode, dto.source);
    return { attributed: true };
  }
}
