import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { fetchProfile } from '@/services/profiles';

export function useAccountStatus() {
  const { user } = useAuth();

  const { data: profile, isLoading } = useQuery({
    queryKey: ['profile-status', user?.id],
    queryFn: () => fetchProfile(user!.id),
    enabled: !!user,
    staleTime: 30_000,
  });

  const isBlocked =
    profile?.account_status === 'suspended' || profile?.account_status === 'restricted';

  return {
    profile,
    isBlocked,
    loading: isLoading,
  };
}
