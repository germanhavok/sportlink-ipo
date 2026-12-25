import type { components, paths } from './schema/auth-service';

/** Пути auth-service — типизация для `openapi-fetch` (`createClient<IAuthServicePaths>`). */
export type IAuthServicePaths = paths;

/** Все DTO auth-service, сгенерированные из `schema/auth-service.openapi.json` (`yarn gen:api`). */
export type IAuthServiceSchemas = components['schemas'];

/** Единый формат тела ошибки auth-service. */
export type IErrorResponse = IAuthServiceSchemas['ErrorResponseDto'];
