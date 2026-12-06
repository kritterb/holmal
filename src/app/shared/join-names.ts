/** "Anna" · "Anna und Tim" · "Anna, Tim und Lea" (the word for "and" is passed in). */
export function joinNames(names: readonly string[], andWord: string): string {
  if (names.length <= 1) {
    return names[0] ?? '';
  }
  return `${names.slice(0, -1).join(', ')} ${andWord} ${names[names.length - 1]}`;
}
