/** Drops case, accents and apostrophes, so "anejo" finds "Añejo". */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f'’‘]/g, '').toLowerCase();
}

export const searchWords = (query: string): string[] => normalize(query).split(/\s+/).filter(Boolean);

/** Whether some text already says this, so it does not need saying twice. */
export const mentions = (text: string, phrase: string): boolean => normalize(text).includes(normalize(phrase));
