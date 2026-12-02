import {
  Controller,
  Get,
  Patch,
  Post,
  Param,
  Query,
  Body,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AdminService } from './admin.service';
import {
  CreateMasterDataDto,
  ListAuditLogsQueryDto,
  ListMembersQueryDto,
  ListUsersQueryDto,
  SearchMembersQueryDto,
  UpdateMasterDataDto,
  UpdateMemberStatusDto,
  UpdateUserRoleDto,
  UpdateUserStatusDto,
} from './dto/admin.dto';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.VERIFIER, UserRole.ADMIN, UserRole.SUPER_ADMIN)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('stats')
  getStats() {
    return this.adminService.getStats();
  }

  @Get('members')
  listMembers(@Query() query: ListMembersQueryDto) {
    return this.adminService.listMembers(query);
  }

  @Get('members/search')
  searchMembers(@Query() query: SearchMembersQueryDto) {
    return this.adminService.searchMembers(query);
  }

  @Get('members/export')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  exportMembers(
    @Query() query: SearchMembersQueryDto,
    @CurrentUser() actorId: string,
  ) {
    return this.adminService.exportMembers(query, actorId);
  }

  /**
   * Cursor-batched streaming CSV export — supports 1,00,000+ members in O(1) RAM.
   * GET /api/v1/admin/members/export/csv
   */
  @Get('members/export/csv')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async exportMembersCsv(
    @Query() query: SearchMembersQueryDto,
    @CurrentUser() actorId: string,
    @Res() res: Response,
  ) {
    const filename = `vipra-members-${new Date().toISOString().slice(0, 10)}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    await this.adminService.streamMembersCsv(query, actorId, res);
  }

  @Get('members/:id')
  getMemberDetail(@Param('id') id: string) {
    return this.adminService.getMemberDetail(id);
  }

  @Patch('members/:id/status')
  updateMemberStatus(
    @Param('id') id: string,
    @Body() dto: UpdateMemberStatusDto,
    @CurrentUser() actorId: string,
  ) {
    return this.adminService.updateMemberStatus(id, dto, actorId);
  }

  @Get('audit-logs')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  listAuditLogs(@Query() query: ListAuditLogsQueryDto) {
    return this.adminService.listAuditLogs(query);
  }

  @Post('master-data')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  createMasterData(
    @Body() dto: CreateMasterDataDto,
    @CurrentUser() actorId: string,
  ) {
    return this.adminService.createMasterData(dto, actorId);
  }

  @Patch('master-data/:id')
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  updateMasterData(
    @Param('id') id: string,
    @Body() dto: UpdateMasterDataDto,
    @CurrentUser() actorId: string,
  ) {
    return this.adminService.updateMasterData(id, dto, actorId);
  }

  // ── SUPER_ADMIN Account & Role Governance ─────────────────────────────────

  @Get('users')
  @Roles(UserRole.SUPER_ADMIN)
  listUsers(@Query() query: ListUsersQueryDto) {
    return this.adminService.listUsers(query);
  }

  @Patch('users/:id/role')
  @Roles(UserRole.SUPER_ADMIN)
  updateUserRole(
    @Param('id') id: string,
    @Body() dto: UpdateUserRoleDto,
    @CurrentUser() actorId: string,
  ) {
    return this.adminService.updateUserRole(id, dto, actorId);
  }

  @Patch('users/:id/status')
  @Roles(UserRole.SUPER_ADMIN)
  updateUserStatus(
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
    @CurrentUser() actorId: string,
  ) {
    return this.adminService.updateUserStatus(id, dto, actorId);
  }
}

