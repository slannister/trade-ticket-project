import type { Listing, User } from './api';

// The standalone build never calls Flask or reads an existing login.
export const standalone = process.env.NEXT_PUBLIC_PORTABLE === '1';
export function inDemo() {
  return standalone || (typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('demo') === '1');
}

export const visitor: User = {
  id: 'visitor', email: 'guest@example.invalid', display_name: '體驗會員', phone: null,
};
const seller = {id: 'host', display_name: '示範刊登人', email: 'host@example.invalid'};
const events = [
  ['演唱會', '春日爵士音樂會'], ['體育賽事', '週末棒球賽'],
  ['戲劇舞台', '月光劇場'], ['展覽 / 市集', '植物插畫展'],
];

function fixtures() {
  const result: Listing[] = [];
  for (const location of ['台中', '台北', '高雄']) {
    for (const quantity of [2, 1]) {
      for (const [category, title] of events) {
        const price = quantity * 600;
        result.push({
          id: 'ticket-' + result.length, title: title + ' · ' + quantity + ' 張',
          type: 'transfer', location, category, quantity, status: 'active',
          owner_id: seller.id, owner: seller, urgency: 'normal', delivery_method: 'meetup',
          description: '這是虛構的示範票券，可試試收藏或詢問刊登人。', swap_preferences: null,
          images: [], face_value: price, buy_now: price,
          created_at: new Date(Date.now() - result.length * 3600000).toISOString(),
          expires_at: new Date(Date.now() + quantity * 7 * 86400000).toISOString(),
        });
      }
    }
  }
  return result;
}

type Message = {
  id: string; sender_id: string; sender_contact: string; message: string;
  created_at: string; read: boolean; listing: {title: string};
};
const listings = fixtures();
const saved = new Set<string>();
const threads: Message[] = [];
const replies = new Map<string, Message[]>();
let nextId = 100;

function browse(params: URLSearchParams) {
  const words = (params.get('search') || '').toLowerCase().split(/\s+/);
  const get = (key: string) => params.get(key) || '';
  const ranges = ['created', 'expires'] as const;
  for (const key of ranges) {
    if (get(key + '_end') && get(key + '_start') > get(key + '_end')) {
      throw new Error('起日需早於或等於迄日。');
    }
  }
  const all = listings.filter(item => {
    const text = [item.title, item.description, item.location].join(' ').toLowerCase();
    return (!get('type') || get('type') === item.type) &&
      (!get('category') || get('category') === item.category) &&
      (!get('delivery') || get('delivery') === item.delivery_method) &&
      item.quantity >= Number(get('quantity_min')) &&
      words.every(term => text.includes(term)) &&
      ranges.every(key => {
        const date = item[`${key}_at`]?.slice(0, 10);
        const from = get(key + '_start'), to = get(key + '_end');
        if (!date) return !from && !to;
        return (!from || date >= from) && (!to || date <= to);
      });
  });
  const per = Number(get('per_page') || 12);
  const start = (Number(get('page') || 1) - 1) * per;
  return { listings: all.slice(start, start + per), pagination: {total: all.length, pages: Math.ceil(all.length / per)} };
}

export function demoRequest(path: string, options: RequestInit = {}): unknown {
  options.signal?.throwIfAborted();
  const url = new URL(path, 'https://demo.invalid');
  const [, group, id, action] = url.pathname.split('/');
  const method = options.method || 'GET';
  const data = typeof options.body === 'string' ? JSON.parse(options.body) : {};
  if (group === 'favorites') {
    if (method === 'GET') return {favorites: listings.filter(item => saved.has(item.id))};
    if (method === 'POST') saved.add(id);
    if (method === 'DELETE') saved.delete(id);
    return {};
  }
  if (group === 'listings') {
    if (id === 'mine') return {listings: listings.filter(item => item.owner_id === visitor.id)};
    if (!id && method === 'GET') return browse(url.searchParams);
    if (!id && method === 'POST') {
      const listing = {...data, id: String(++nextId), status: 'active', owner_id: visitor.id,
        owner: visitor, created_at: new Date().toISOString()};
      listings.unshift(listing);
      return {listing};
    }
    const index = listings.findIndex(item => item.id === id);
    const listing = listings[index];
    if (!listing) throw new Error('找不到這張票。');
    if (method === 'GET') return {listing};
    if (listing.owner_id !== visitor.id) throw new Error('只能修改自己的示範票券。');
    if (method === 'PUT') listings[index] = {...listing, ...data};
    if (method === 'DELETE') {
      listings.splice(index, 1);
      saved.delete(id);
    }
    return {};
  }
  if (group === 'inquiries') {
    if (method === 'GET') return {inquiries: id ? replies.get(id) || [] : threads};
    if (action === 'read') return {};
    const title = listings.find(item => item.id === data.listing_id)?.title ||
      threads.find(item => item.id === id)?.listing.title || '';
    const message = {id: String(++nextId), message: data.message, sender_id: visitor.id,
      sender_contact: visitor.display_name, listing: {title}, read: true, created_at: new Date().toISOString()};
    if (id) {
      replies.set(id, [...(replies.get(id) || []), message]);
      return {reply: message};
    }
    threads.unshift(message);
    return {inquiry: message};
  }
  throw new Error('此功能僅限完整版使用。');
}
