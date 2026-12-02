import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AccountStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { ROLES_KEY } from '../decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const accountId = request.user as string | undefined;

    if (!accountId) {
      throw new ForbiddenException('Missing authenticated account');
    }

    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { role: true, status: true },
    });

    if (!account || account.status !== AccountStatus.ACTIVE) {
      throw new ForbiddenException('Account is not active');
    }

    if (!requiredRoles.includes(account.role)) {
      throw new ForbiddenException('Insufficient permissions for this action');
    }

    return true;
  }
}

