import { demoRequest, inDemo } from './demo';
export type User = { id: string; email: string; display_name: string; phone: string | null };
export type Listing = {
  id: string;
  title: string;
  type: string;
  category: string | null;
  description: string | null;
  face_value: number | null;
  buy_now: number | null;
  quantity: number;
  location: string | null;
  urgency: string;
  delivery_method: string | null;
  expires_at: string | null;
  created_at: string;
  owner_id: string;
  owner: Pick<User, 'display_name' | 'email' | 'id'> | null;
  images: (string | { url: string })[];
  swap_preferences: string | null;
  status: string;
};
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (inDemo()) return demoRequest(path, options) as T;
  const headers = new Headers(options.headers);
  const token = localStorage.getItem('auth_token');
  if (token) headers.set('Authorization', 'Bearer ' + token);
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  const response = await fetch('/api' + path, { ...options, headers, cache: 'no-store' });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    if (token && (response.status === 401 || (response.status === 422 && result?.msg))) {
      window.dispatchEvent(new Event('tikswap:expired'));
    }
    throw new Error(result?.error || result?.msg || 'API error (' + response.status + ')');
  }
  return result.data ?? result;
}

export function photos(item: Listing): string[] {
  return item.images.map(image => typeof image === 'string' ? image : image.url)
    .filter(url => /^(\/uploads\/|https?:\/\/)/.test(url));
}

export const categories: Record<string, string> = {
  '演唱會': 'Concerts', '體育賽事': 'Sports', '戲劇舞台': 'Theatre', '綜藝活動': 'Events',
  '展覽 / 市集': 'Exhibitions', '收藏品 / 周邊': 'Collectibles', '其他': 'Other',
};
export const types: Record<string, [string,string]> = {
  auction: ['出售','Sale'], transfer: ['讓票','Transfer'], swap: ['交換','Swap'], request: ['求票','Wanted'],
};

export function formatPrice(item: Listing, en: boolean) {
  const value = item.buy_now ?? item.face_value;
  if (item.type === 'swap') return en ? 'Swap' : '交換';
  if (value == null) return en ? 'Ask seller' : '洽詢刊登人';
  return 'NT$' + value.toLocaleString('en-US');
}
