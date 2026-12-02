import { SetMetadata } from '@nestjs/common';
import { UserRole } from '@prisma/client';

export const ROLES_KEY = 'roles';

/**
 * Restricts route access to accounts with one of the specified UserRoles.
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

