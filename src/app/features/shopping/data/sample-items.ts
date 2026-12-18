import { newShoppingItem, ShoppingItem } from '../shopping-item';

const OPEN_ITEMS = [
  'Bananen',
  '500 g Tomaten',
  'Zwiebeln',
  '6 Brötchen',
  'Milch',
  'Joghurt',
  'Hackfleisch',
  'Spaghetti',
  'Passierte Tomaten',
  'Toilettenpapier',
];

const ALREADY_BOUGHT = ['Butter', 'Eier', 'Äpfel', 'Kaffee', 'Käse', 'Wasser', 'Brot', 'Gurke'];

/** Demo data for the mock mode, so the list never starts empty. */
export function createSampleItems(): ShoppingItem[] {
  const now = Date.now();

  const openItems = OPEN_ITEMS.map((name, index) => createItem(name, false, now - index));
  const boughtItems = ALREADY_BOUGHT.map((name, index) =>
    createItem(name, true, now - 60_000 * (index + 1)),
  );

  return [...openItems, ...boughtItems];
}

function createItem(name: string, isDone: boolean, updatedAt: number): ShoppingItem {
  return newShoppingItem(name, { isDone, updatedAt, createdAt: updatedAt, listedAt: updatedAt });
}
