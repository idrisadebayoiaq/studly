import { supabase } from '@/lib/supabase';

export type CleanupEntityType = 'post' | 'message' | 'status';

export async function deleteEntityAndMedia(
  entityType: CleanupEntityType,
  entityId: string
) {
  const { data, error } = await supabase.functions.invoke('media-cleanup', {
    body: {
      entity_type: entityType,
      entity_id: entityId,
    },
  });

  if (error) {
    const context = (error as { context?: Response }).context;
    if (context && typeof context.json === 'function') {
      try {
        const body = await context.json();
        if (body?.error) throw new Error(String(body.error));
      } catch (inner) {
        if (inner instanceof Error && inner.message !== error.message) throw inner;
      }
    }
    throw new Error(error.message || 'Delete failed');
  }
  if (data?.error) throw new Error(String(data.error));
  return data;
}
