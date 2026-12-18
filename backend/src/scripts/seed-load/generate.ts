/** Pure generators of the load-test seed (`seed-load.ts`), kept apart so they can be tested. */

export interface Family {
  keywords: string[];
  messages: string[];
}

export interface Fragments {
  prefixes: string[];
  suffixes: string[];
}

export type Random = () => number;

export const pick = <T>(items: readonly T[], rand: Random): T =>
  items[Math.floor(rand() * items.length)]!;

/** Zipf weights: rank 1 weighs 1, rank n weighs 1/n^s. A few heavy hitters, a long tail. */
export const zipf = (n: number, s = 1) => Array.from({ length: n }, (_, i) => 1 / (i + 1) ** s);

/** Returns a sampler drawing an index with probability proportional to its weight. */
export function weightedPicker(weights: readonly number[], rand: Random): () => number {
  const cumulative: number[] = [];
  let total = 0;
  for (const weight of weights) cumulative.push((total += weight));
  return () => {
    const target = rand() * total;
    let lo = 0;
    let hi = cumulative.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cumulative[mid]! > target) hi = mid;
      else lo = mid + 1;
    }
    return lo;
  };
}

export const stripAccents = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/œ/g, "oe")
    .replace(/Œ/g, "Oe");

/** One typing slip in a word of 5+ letters: two letters swapped, one dropped or one doubled. */
export function addTypo(text: string, rand: Random): string {
  const words = [...text.matchAll(/\p{L}{5,}/gu)];
  if (words.length === 0) return text;
  const word = pick(words, rand);
  const i = 1 + Math.floor(rand() * (word[0].length - 2));
  const w = word[0];
  const kind = Math.floor(rand() * 3);
  const slipped =
    kind === 0
      ? w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2)
      : kind === 1
        ? w.slice(0, i) + w.slice(i + 1)
        : w.slice(0, i) + w[i] + w.slice(i);
  return text.slice(0, word.index) + slipped + text.slice(word.index + w.length);
}

/**
 * A message of the family: a template with `{k}` replaced by a keyword, sometimes wrapped in a
 * generic opener/closer so the amplified volume has few exact duplicates. `typo` is the share of
 * messages that lose their accents or get a typing slip, to exercise the fuzzy search.
 */
export function makeMessage(
  family: Family,
  fragments: Fragments,
  rand: Random,
  typo = 0.05,
): { text: string; typo: boolean } {
  let text = pick(family.messages, rand).replaceAll("{k}", () => pick(family.keywords, rand));
  if (rand() < 0.3) text = `${pick(fragments.prefixes, rand)} ${text}`;
  if (rand() < 0.3) text = `${text} ${pick(fragments.suffixes, rand)}`;
  if (rand() >= typo) return { text, typo: false };
  return { text: rand() < 0.5 ? stripAccents(text) : addTypo(text, rand), typo: true };
}
