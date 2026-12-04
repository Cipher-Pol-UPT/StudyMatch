// The backend supplies item codes. Display a readable name until the item catalogue has its own labels.
export function itemName(code: string) {
  return code.replace(/^(FRAME|EFFECT|GRADIENT|PASS|TITLE|OPENING|STICKER)_/, '')
    .toLowerCase().replace(/(^|[_-])([a-z0-9])/g, (_, separator: string, letter: string) =>
      (separator ? ' ' : '') + letter.toUpperCase());
}
