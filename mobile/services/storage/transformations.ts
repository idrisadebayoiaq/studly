import type { MediaAsset } from './types';

/** Dynamic Cloudinary delivery transforms — no extra stored copies. */
export function cloudinaryDeliveryUrl(
  secureUrlOrPublicId: string,
  variant: 'original' | 'feed' | 'thumb' | 'avatar' | 'banner' = 'original'
): string {
  if (!secureUrlOrPublicId.includes('res.cloudinary.com')) {
    return secureUrlOrPublicId;
  }

  const transforms: Record<string, string> = {
    original: '',
    // Fit within feed bounds without cropping — TikTok-style letterboxing handled client-side
    feed: 'c_limit,w_1080,h_1920,q_auto,f_auto',
    thumb: 'c_fill,w_320,h_320,q_auto,f_auto',
    avatar: 'c_fill,w_400,h_400,q_auto,f_auto',
    banner: 'c_fill,w_1600,h_500,q_auto,f_auto',
  };

  const t = transforms[variant];
  if (!t) return secureUrlOrPublicId;

  return secureUrlOrPublicId.replace('/upload/', `/upload/${t}/`);
}

export function getMediaUrl(
  asset: Pick<MediaAsset, 'secure_url' | 'provider' | 'cloudinary_public_id'>,
  variant: 'original' | 'feed' | 'thumb' | 'avatar' | 'banner' = 'original'
): string {
  const url = asset.secure_url ?? '';
  if (asset.provider === 'cloudinary') return cloudinaryDeliveryUrl(url, variant);
  return url;
}
