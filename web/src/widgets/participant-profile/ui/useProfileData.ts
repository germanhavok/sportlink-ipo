import { getMyProfileQueryOptions } from '@/shared/api/profile/api/getMyProfile';
import { getSportsQueryOptions } from '@/shared/api/sports/api/getSports';
import { useQuery } from '@tanstack/react-query';

/** Профиль участника и справочник видов спорта — всё, что нужно знакомству и «Моему профилю». */
export const useProfileData = () => {
  const profileQuery = useQuery(getMyProfileQueryOptions());
  const sportsQuery = useQuery(getSportsQueryOptions());

  return {
    profile: profileQuery.data,
    sports: sportsQuery.data,
    isPending: profileQuery.isPending || sportsQuery.isPending,
    error: profileQuery.error ?? sportsQuery.error,
    retry: () => {
      if (profileQuery.isError) void profileQuery.refetch();
      if (sportsQuery.isError) void sportsQuery.refetch();
    },
  };
};
