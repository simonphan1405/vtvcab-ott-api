import type { UserRole } from '@prisma/client';
import { Reflector } from '@nestjs/core';

export const RequiredRoles = Reflector.createDecorator<UserRole[]>();
export const Roles = (...roles: UserRole[]) => RequiredRoles(roles);
