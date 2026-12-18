// Turning one input into several items: "Milch, Eier und Brot" → Milch, Eier, Brot.
// Mirrors private.split_spoken_items() in the database, which Alexa uses.

const SEPARATORS = /\s*(?:,|;|\n|&|\s+und\s+|\s+and\s+|\s+sowie\s+)\s*/i;
const LIST_MARKS = /[,;\n]/;

/**
 * Spoken input: every "und" separates items, because speech recognition rarely
 * produces commas. Drops the full stop at the end and repeated names.
 */
export function splitSpokenItems(text: string): string[] {
  const names = text
    .split(SEPARATORS)
    .map((part) => part.replace(/\s+/g, ' ').replace(/^[\s.!?]+|[\s.!?]+$/g, ''))
    .filter((part) => part !== '');
  return uniqueIgnoringCase(names);
}

/**
 * Typed (or dictated) input: only split when it looks like a list, i.e. has a comma.
 * "Milch, Eier und Brot" → three items, but "Salz und Pfeffer" stays one item.
 */
export function splitTypedItems(text: string): string[] {
  return LIST_MARKS.test(text) ? splitSpokenItems(text) : [text];
}

function uniqueIgnoringCase(names: string[]): string[] {
  const seen = new Set<string>();
  return names.filter((name) => {
    const key = name.toLowerCase();
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}
