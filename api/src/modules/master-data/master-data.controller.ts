import { Controller, Get, Param, UseGuards, Headers } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { MasterDataService } from './master-data.service';

@Controller('master-data')
@UseGuards(JwtAuthGuard)
export class MasterDataController {
  constructor(private readonly masterDataService: MasterDataService) {}

  /**
   * GET /api/v1/master-data/:category
   * Returns active dropdown options for the given category.
   * Category is validated against a server-side allowlist — never raw user input to DB.
   */
  @Get(':category')
  async getMasterData(
    @Param('category') category: string,
    @Headers('accept-language') acceptLanguage: string,
  ) {
    const locale = acceptLanguage?.startsWith('hi') ? 'hi' : 'en';
    return this.masterDataService.getMasterData(category, locale);
  }
}
