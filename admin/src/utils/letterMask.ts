/** Reguła z docs/spec/01-model-danych.md (puste letter_mask). */
export function computeLetterMaskFromPlaceName(placeName: string): string {
  const words = placeName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return '';
  }

  const parts: string[] = [];
  const first = words[0];
  parts.push(first.length <= 2 ? first : first.slice(0, 2));

  for (let i = 1; i < words.length; i += 1) {
    const word = words[i];
    if (word.length > 0) {
      parts.push(word.slice(0, 1));
    }
  }

  return parts.join(' ');
}

export function maskPreview(placeName: string, letterMask: string): string {
  const custom = letterMask.trim();
  if (custom) {
    return custom;
  }
  return computeLetterMaskFromPlaceName(placeName);
}