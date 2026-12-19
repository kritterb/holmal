import { assertEquals } from 'jsr:@std/assert@^1';
import { describeBatch, type ItemBatch, toPushPayload } from './notification.ts';

const batch = (overrides: Partial<ItemBatch>): ItemBatch => ({
  endpoint: 'https://push.example/1',
  p256dh: 'p',
  auth_key: 'a',
  language: 'de',
  sender: 'Kai',
  item_names: ['Milch', 'Eier', 'Brot'],
  item_count: 3,
  ...overrides,
});

Deno.test('names the sender and lists the items', () => {
  assertEquals(describeBatch(batch({})), {
    title: 'Kai hat 3 Artikel auf die Liste gesetzt',
    body: 'Milch, Eier, Brot',
  });
});

Deno.test('shortens long batches', () => {
  const names = ['Milch', 'Eier', 'Brot', 'Käse', 'Senf', 'Salz', 'Reis'];
  assertEquals(describeBatch(batch({ item_names: names, item_count: 7 })).body,
    'Milch, Eier, Brot, Käse, Senf und 2 weitere');
});

Deno.test('works without a sender', () => {
  assertEquals(describeBatch(batch({ sender: null, item_names: ['Senf'], item_count: 1 })), {
    title: '1 neuer Artikel auf der Liste',
    body: 'Senf',
  });
});

Deno.test('speaks English', () => {
  assertEquals(describeBatch(batch({ language: 'en', item_names: names7(), item_count: 7 })), {
    title: 'Kai added 7 items to the list',
    body: 'a, b, c, d, e and 2 more',
  });
});

Deno.test('payload opens the app when tapped', () => {
  const payload = JSON.parse(toPushPayload({ title: 't', body: 'b' }));
  assertEquals(payload.notification.data.onActionClick.default.operation, 'navigateLastFocusedOrOpen');
});

function names7() {
  return ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
}
