import type { ITokenPair } from '@/shared/api/auth/model/types';
import { useQueryClient } from '@tanstack/react-query';
import { persistTokenPair } from './persistTokenPair';

/**
 * Применяет пару токенов после входа или регистрации: сохраняет куки и перезапрашивает активные запросы,
 * чтобы шапка и страницы сразу увидели новый аккаунт.
 */
export const useApplyTokenPair = () => {
  const queryClient = useQueryClient();

  return async (tokens: ITokenPair) => {
    await persistTokenPair(tokens);
    await queryClient.invalidateQueries();
  };
};
