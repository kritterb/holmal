/** One row of claim_item_notifications(): a batch of items for one device. */
export interface ItemBatch {
  endpoint: string;
  p256dh: string;
  auth_key: string;
  language: string;
  /** Who added the items, or null (e.g. reopened via Alexa). */
  sender: string | null;
  /** Oldest first. */
  item_names: string[];
  item_count: number;
}

export interface Notification {
  title: string;
  body: string;
}

/** More names make the notification hard to read on a lock screen. */
const MAX_NAMES_SHOWN = 5;

/**
 * "Kai hat 3 Artikel auf die Liste gesetzt" – "Milch, Eier, Brot"
 * "3 neue Artikel auf der Liste" – "Milch, Eier, Brot, Käse, Senf und 2 weitere"
 */
export function describeBatch(batch: ItemBatch): Notification {
  const isGerman = batch.language !== 'en';
  const count = batch.item_count;
  const shown = batch.item_names.slice(0, MAX_NAMES_SHOWN);
  const hidden = count - shown.length;

  let title: string;
  if (isGerman) {
    const items = count === 1 ? '1 Artikel' : `${count} Artikel`;
    title = batch.sender
      ? `${batch.sender} hat ${items} auf die Liste gesetzt`
      : `${count === 1 ? '1 neuer Artikel' : `${count} neue Artikel`} auf der Liste`;
  } else {
    const items = count === 1 ? '1 item' : `${count} items`;
    title = batch.sender
      ? `${batch.sender} added ${items} to the list`
      : `${count === 1 ? '1 new item' : `${count} new items`} on the list`;
  }

  let body = shown.join(', ');
  if (hidden > 0) {
    body += isGerman ? ` und ${hidden} weitere` : ` and ${hidden} more`;
  }
  return { title, body };
}

/**
 * Payload in the format of Angular's service worker (ngsw), which shows it as a
 * notification and opens the app when it is tapped.
 */
export function toPushPayload(notification: Notification): string {
  return JSON.stringify({
    notification: {
      title: notification.title,
      body: notification.body,
      icon: '/icons/icon-192.png',
      // Same tag: a newer notification replaces an unread older one.
      tag: 'new-items',
      renotify: true,
      data: {
        onActionClick: {
          default: { operation: 'navigateLastFocusedOrOpen', url: '/' },
        },
      },
    },
  });
}
