/** Characters on the board with an initiative, highest first. */
export function getInitiativeEntries(tokens, characters) {
  const entries = [];
  for (const token of tokens) {
    const char = characters.find((c) => c.id === token.characterId);
    if (char && char.initiative != null) entries.push({ token, char });
  }
  return entries.sort((a, b) => b.char.initiative - a.char.initiative);
}

/**
 * The character after `currentId`, wrapping around: the first one when the
 * turns have not started, null when nobody has initiative.
 */
export function nextTurn(entries, currentId) {
  if (entries.length === 0) return null;
  const idx = entries.findIndex((e) => e.char.id === currentId);
  return entries[(idx + 1) % entries.length].char.id;
}
