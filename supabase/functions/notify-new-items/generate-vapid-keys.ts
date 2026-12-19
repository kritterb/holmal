// Creates the key pair for Web Push (run once):
//
//   deno run --allow-write=<file> generate-vapid-keys.ts <file>
//
// Writes the full key pair (secret!) as JSON to <file> and prints only the public
// key. Then:
//   supabase secrets set VAPID_KEYS="$(cat <file>)" && rm <file>
// and put the public key into src/environments/environment.ts (push.vapidPublicKey).

import { exportApplicationServerKey, exportVapidKeys, generateVapidKeys } from '@negrel/webpush';

const file = Deno.args[0];
if (!file) {
  console.error('Usage: deno run --allow-write=<file> generate-vapid-keys.ts <file>');
  Deno.exit(1);
}
const keys = await generateVapidKeys({ extractable: true });
await Deno.writeTextFile(file, JSON.stringify(await exportVapidKeys(keys)), { mode: 0o600 });
console.log(await exportApplicationServerKey(keys));
