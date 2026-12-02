import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/**
 * Extracts the accountId from the JWT-authenticated request.
 * Usage: @CurrentUser() accountId: string
 */
export const CurrentUser = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): string => {
    const request = ctx.switchToHttp().getRequest();
    return request.user; // JwtStrategy.validate() returns accountId as req.user
  },
);
