/**
 * Which ingredients a step pours. Recipes are prose, so this reads the prose:
 * the guided mode uses it to put amounts beside the step, the recipe page to
 * mark names, and `lib/ai/method-check.ts` to find what a method forgot.
 * It works on either language.
 */

const CJK = /[\u3400-\u9fff]/;

/** Words that describe an ingredient without naming it. Alone they match nothing. */
const DESCRIBING =
  /^(?:fresh|freshly|squeezed|chilled|cold|hot|warm|dry|sweet|white|dark|light|red|green|black|golden|gold|silver|blanco|reposado|aged|london|extra|unsweetened|sparkling|plain|pure|large|small|thin|strong|a|an|of|the|and|or|with|for|in|to)$/;

const QUALIFIER_CN = /^(?:新鲜的?|鲜榨的?|鲜|现磨|现泡|冰镇|冷藏|热的?|浓的?|少许|适量)(?=.{2})/;
const PARENTHESES = /[（(][^（()）]*[）)]/g;

const singular = (word: string) =>
  word.length > 3 ? word.replace(/ies$/, "y").replace(/([^s])s$/, "$1") : word;
/** Matches a singular word and its plural. */
const eitherNumber = (word: string) =>
  /[a-z]y$/.test(word) ? `${word.slice(0, -1)}(?:y|ies)` : `${word}(?:e?s)?`;
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The ways a step may name an ingredient, longest first. */
function aliases(name: string): string[] {
  const bare = name.replace(PARENTHESES, " ").trim() || name;
  const found = new Set<string>();
  if (CJK.test(bare)) {
    const core = bare.replace(/\s+/g, "").replace(QUALIFIER_CN, "");
    found.add(bare).add(core);
    for (let length = core.length - 1; length >= 2; length -= 1) {
      found.add(core.slice(-length)).add(core.slice(0, length));
    }
  } else {
    const words = bare.toLowerCase().split(/[\s,/-]+/).filter(Boolean).map(singular);
    const core = words.slice(Math.max(0, words.findIndex((word) => !DESCRIBING.test(word))));
    found.add(words.join(" "));
    for (let length = core.length; length >= 1; length -= 1) {
      for (const part of [core.slice(-length), core.slice(0, length)]) {
        if (!part.every((word) => DESCRIBING.test(word))) found.add(part.join(" "));
      }
    }
  }
  return [...found].sort((a, b) => b.length - a.length);
}

export interface Mention {
  /** Index of the ingredient. */
  index: number;
  start: number;
  end: number;
}

/**
 * Where a text names the ingredients. A short name inside a longer one belongs
 * to the longer one: "柠檬" in "柠檬皮" is the peel, not the juice.
 */
export function mentionedIngredients(text: string, names: readonly string[]): Mention[] {
  const haystack = text.toLowerCase();
  const hits: Mention[] = [];
  names.forEach((name, index) => {
    for (const alias of aliases(name)) {
      // A wine glass is not wine.
      const pattern = CJK.test(alias)
        ? `${escape(alias.toLowerCase())}(?!杯)`
        : `\\b${alias.split(" ").map((word) => eitherNumber(escape(word))).join("[\\s-]+")}\\b(?! (?:glass|flute|coupe))`;
      const found = [...haystack.matchAll(new RegExp(pattern, "g"))];
      if (found.length === 0) continue;
      hits.push(...found.map((match) => ({ index, start: match.index, end: match.index + match[0].length })));
      break;
    }
  });
  return hits
    .filter(
      (hit) =>
        !hits.some(
          (other) =>
            other.index !== hit.index &&
            other.start <= hit.start &&
            other.end >= hit.end &&
            other.end - other.start > hit.end - hit.start,
        ),
    )
    .sort((a, b) => a.start - b.start || b.end - a.end);
}

/** "Everything else", said without naming it. */
const COLLECTIVE =
  /所有(?!人)|全部|其余|其他|剩余|剩下|各种|上述|以上|(?:将|把)(?:原料|材料|酒液?)|\ball (?:of )?(?:the )?(?:\w+ )?(?:ingredient|liquid|measured)|\beverything|\b(?:remaining|other|rest of the|above) (?:\w+ )?(?:ingredient|liquid)|\bthe ingredient/i;
const EXCEPT_CN = /除(?:了)?(.+?)(?:以外|之外|外)/g;
const EXCEPT_EN = /\b(?:except|apart from|besides|other than|but)(?: for)? ([^,.;]+)/gi;

/**
 * For each step, the ingredients it handles. "Shake everything except the soda"
 * takes in whatever no other step names.
 */
export function ingredientsByStep(steps: readonly string[], names: readonly string[]): number[][] {
  const mentioned = steps.map((step) => mentionedIngredients(step, names));
  const excluded = steps.map((step, index) => {
    const spans = [...step.matchAll(EXCEPT_CN), ...step.matchAll(EXCEPT_EN)].map((match) => [match.index, match.index + match[0].length]);
    return new Set(
      mentioned[index].filter((hit) => spans.some(([from, to]) => hit.start >= from && hit.end <= to)).map((hit) => hit.index),
    );
  });
  const named = mentioned.map((hits, step) => [...new Set(hits.map((hit) => hit.index))].filter((index) => !excluded[step].has(index)));

  const taken = new Set<number>();
  return steps.map((step, at) => {
    const own = named[at];
    const swept = COLLECTIVE.test(step)
      ? names.map((_, index) => index).filter(
          (index) => !taken.has(index) && !own.includes(index) && !excluded[at].has(index) && !named.some((list, other) => other > at && list.includes(index)),
        )
      : [];
    const all = [...swept, ...own].sort((a, b) => a - b);
    for (const index of all) taken.add(index);
    return all;
  });
}

/** For each step, only what goes in for the first time there: that is where the full amount belongs. */
export function poursByStep(steps: readonly string[], names: readonly string[]): number[][] {
  const poured = new Set<number>();
  return ingredientsByStep(steps, names).map((items) => {
    const fresh = items.filter((index) => !poured.has(index));
    for (const index of fresh) poured.add(index);
    return fresh;
  });
}
