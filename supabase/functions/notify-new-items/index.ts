// notify-new-items: sends "Kai hat 3 Artikel auf die Liste gesetzt" push notifications.
//
//   pg_cron (every minute, only when a list has news and was quiet for 2 minutes)
//     ──POST with x-notify-secret──► here
//       1. claim_item_notifications(secret): one row per device and batch
//       2. encrypt and send each notification to the device's push service (Web Push)
//       3. forget_push_subscriptions(secret, …) for devices that no longer exist
//
// Deployed without JWT verification (see supabase/config.jsonc): the database checks
// the secret, which it created itself (migration 20261219100000). Needs one secret:
//   VAPID_KEYS  the key pair from generate-vapid-keys.ts (JSON); its public half is
//               in the app (environment.ts → push.vapidPublicKey)

import '@supabase/functions-js/edge-runtime.d.ts';
import { ApplicationServer, importVapidKeys, PushMessageError, Urgency } from '@negrel/webpush';
import { describeBatch, type ItemBatch, toPushPayload } from './notification.ts';

/** Shown to push services in case they need to reach the app's operator. */
const CONTACT = 'https://holmal.vercel.app';
/** A shopping list notification is useless after a day. */
const TIME_TO_LIVE_SECONDS = 24 * 60 * 60;

export default {
  async fetch(req: Request): Promise<Response> {
    if (req.method !== 'POST') {
      return new Response('Method not allowed', { status: 405 });
    }
    const secret = req.headers.get('x-notify-secret');
    if (!secret) {
      return new Response('Forbidden', { status: 403 });
    }
    const vapidKeys = Deno.env.get('VAPID_KEYS');
    if (!vapidKeys) {
      console.error('VAPID_KEYS is not set');
      return new Response('Not configured', { status: 500 });
    }

    const claim = await callDatabase('claim_item_notifications', { secret });
    if (claim.status === 401) {
      return new Response('Forbidden', { status: 403 });
    }
    const batches = claim.rows as ItemBatch[];

    const server = await ApplicationServer.new({
      contactInformation: CONTACT,
      vapidKeys: await importVapidKeys(JSON.parse(vapidKeys), { extractable: false }),
    });

    const gone: string[] = [];
    let sent = 0;
    await Promise.all(
      batches.map(async (batch) => {
        const subscriber = server.subscribe({
          endpoint: batch.endpoint,
          keys: { p256dh: batch.p256dh, auth: batch.auth_key },
        });
        try {
          await subscriber.pushTextMessage(toPushPayload(describeBatch(batch)), {
            ttl: TIME_TO_LIVE_SECONDS,
            urgency: Urgency.Normal,
          });
          sent++;
        } catch (error) {
          if (error instanceof PushMessageError && error.isGone()) {
            gone.push(batch.endpoint);
          } else {
            console.error('Push failed:', String(error));
          }
        }
      }),
    );

    if (gone.length > 0) {
      await callDatabase('forget_push_subscriptions', { secret, endpoints: gone });
    }
    return Response.json({ batches: batches.length, sent, forgotten: gone.length });
  },
};

/** Calls a database function with the public API key; the secret protects it. */
async function callDatabase(
  name: string,
  args: Record<string, unknown>,
): Promise<{ status: number; rows: unknown[] }> {
  const response = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: publishableKey(), 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    // The functions raise SQLSTATE 28000 for a wrong secret.
    if (body?.code === '28000') {
      return { status: 401, rows: [] };
    }
    throw new Error(`${name} failed with ${response.status}: ${JSON.stringify(body)}`);
  }
  return { status: response.status, rows: Array.isArray(body) ? body : [] };
}

/** The project's public API key, provided by the Edge Functions runtime. */
function publishableKey(): string {
  const keys = Deno.env.get('SUPABASE_PUBLISHABLE_KEYS');
  if (keys) {
    const parsed = JSON.parse(keys) as Record<string, string>;
    if (parsed['default']) {
      return parsed['default'];
    }
  }
  return Deno.env.get('SUPABASE_ANON_KEY')!;
}
