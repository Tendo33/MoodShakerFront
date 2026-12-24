const HAN = /\p{Script=Han}/u;

/**
 * A Chinese text in the pieces it may turn between: words, with what they are written against. Single characters
 * in a row stay together, since what the dictionary does not know (滤冰器) comes out of it one by one.
 */
export function phrases(text: string): string[] {
  if (!HAN.test(text) || typeof Intl.Segmenter === "undefined") return [text];
  const pieces: string[] = [];
  let single = false;
  for (const { segment, isWordLike } of new Intl.Segmenter("zh-CN", { granularity: "word" }).segment(text)) {
    const alone = Boolean(isWordLike) && segment.length === 1;
    const last = pieces.length - 1;
    // Marks close the piece before them, unless they open the next one.
    const joins = last >= 0 && (/[（「『“(\d]$/.test(pieces[last]) || (isWordLike ? alone && single : !/^[（「『“(]/.test(segment)));
    if (joins) pieces[last] += segment;
    else pieces.push(segment);
    single = alone;
  }
  return pieces;
}
