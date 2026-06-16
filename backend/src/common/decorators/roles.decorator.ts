import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
/** Ограничивает доступ к эндпоинту перечисленными ролями: @Roles('ADMIN') */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
