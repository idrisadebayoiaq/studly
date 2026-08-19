import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { fetchCommunity } from '@/services/communities';
import { CommunityForm } from '@/components/community/CommunityForm';
import { LoadingScreen } from '@/components/ui/LoadingScreen';

export default function EditCommunityScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const { data: community, isLoading } = useQuery({
    queryKey: ['community', id],
    queryFn: () => fetchCommunity(id!),
    enabled: !!id,
  });

  if (isLoading) return <LoadingScreen />;
  if (!community) return null;

  return <CommunityForm mode="edit" community={community} />;
}
