import test from 'node:test';
import assert from 'node:assert/strict';
import { demoRequest as api, visitor } from '../web/app/demo.ts';

test('search, favorite and ask about a ticket without a server', () => {
  const events = api('/listings?search=台中+爵士&quantity_min=2');
  assert.equal(events.pagination.total, 1);
  const [item] = events.listings;
  assert.equal(item.title, '春日爵士音樂會 · 2 張');
  api('/favorites/' + item.id, {method:'POST'});
  assert.equal(api('/favorites').favorites[0].id, item.id);
  api('/favorites/' + item.id, {method:'DELETE'});
  assert.deepEqual(api('/favorites').favorites, []);
  api('/inquiries',{method:'POST',body:JSON.stringify({listing_id:item.id, message:'還有票嗎？'})});
  assert.equal(api('/inquiries').inquiries[0].listing.title, item.title);
  assert.throws(() => api('/listings/' + item.id, {method:'DELETE'}));
  assert.throws(() => api('/auth/login'));
});

test('a demo member can create, edit and remove a listing', () => {
  const {listing} = api('/listings',{method:'POST',body:JSON.stringify({title:'試用票'})});
  assert.equal(listing.owner_id, visitor.id);
  const path = '/listings/' + listing.id;
  api(path, { method:'PUT', body:JSON.stringify({title:'已修改'}) });
  assert.equal(api('/listings/mine').listings[0].title, '已修改');
  api(path, {method:'DELETE'});
  assert.deepEqual(api('/listings/mine').listings, []);
});
