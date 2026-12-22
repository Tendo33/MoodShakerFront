import { parseNumericAmount } from "@/lib/measures";

/**
 * The drawing of a glass filling up. Pure, so the waiting page, the guided mode
 * and the tests all read one set of rules.
 *
 * Heights are true: a layer is its millilitres over what the glass holds. "To
 * top" has no millilitres, so it never gets a height of its own. It is a
 * marked space between the last measured layer and the brim.
 */
export interface GlassShape {
  /** Drawn in a 360 × 480 box. The bowl is the first subpath. */
  path: string;
  /** y of the brim's fill line and of the inside bottom. */
  top: number;
  bottom: number;
  /** Millilitres the bowl takes, ice included, up to the fill line. */
  holds: number;
  /** How tall the glass stands beside the others on the menu, out of 100. */
  stands: number;
}

const STEM = "V450 M115 460 H245";
const SHAPES = {
  highball: { path: "M95 40 L107 460 H253 L265 40", top: 62, bottom: 458, holds: 220, stands: 82 },
  flute: { path: `M130 30 C126 190 138 270 180 290 C222 270 234 190 230 30 M180 290 V450 M125 460 H235`, top: 52, bottom: 284, holds: 140, stands: 96 },
  coupe: { path: `M60 110 C70 240 140 270 180 272 C220 270 290 240 300 110 M180 272 ${STEM}`, top: 128, bottom: 268, holds: 130, stands: 70 },
  martini: { path: `M55 90 L180 262 L305 90 M180 262 ${STEM}`, top: 110, bottom: 258, holds: 130, stands: 74 },
  wine: { path: `M100 40 C70 200 110 280 180 286 C250 280 290 200 260 40 M180 286 ${STEM}`, top: 86, bottom: 282, holds: 220, stands: 90 },
  rocks: { path: "M65 190 L78 460 H282 L295 190", top: 212, bottom: 456, holds: 160, stands: 54 },
  mug: { path: "M70 150 V440 Q70 460 90 460 H250 Q270 460 270 440 V150 M270 210 C350 205 350 380 270 375", top: 176, bottom: 456, holds: 230, stands: 52 },
  irish: { path: "M105 60 C100 200 112 290 180 318 C248 290 260 200 255 60 M180 318 V430 M120 450 H240 M256 110 C322 112 312 236 240 240", top: 88, bottom: 312, holds: 220, stands: 76 },
} satisfies Record<string, GlassShape>;

export type GlassKind = keyof typeof SHAPES;

const NAMES: [RegExp, GlassKind][] = [
  [/爱尔兰|irish/i, "irish"],
  [/铜杯|马克|mug/i, "mug"],
  [/笛形|香槟杯|flute/i, "flute"],
  [/马天尼|martini/i, "martini"],
  [/碟形|浅碟|coupe/i, "coupe"],
  [/古典|洛克|岩石|rocks|old fashioned|lowball|tumbler/i, "rocks"],
  [/葡萄酒|红酒杯|白酒杯|气球|wine|balloon|goblet/i, "wine"],
];

/** The glass a recipe names, in either language. Anything unknown is drawn as a highball. */
export function glassShape(name: string | null | undefined): GlassShape & { kind: GlassKind } {
  const kind = NAMES.find(([pattern]) => pattern.test(name ?? ""))?.[1] ?? "highball";
  return { kind, ...SHAPES[kind] };
}

/** Roughly what each ingredient looks like in the glass. First match wins, so the stronger colours lead. */
const TINTS: [RegExp, string][] = [
  [/金巴利|石榴|蔓越莓|番茄|campari|grenadine|cranberry|tomato/i, "#d8321f"],
  [/覆盆子|草莓|raspberry|strawberry/i, "#d93a66"],
  [/阿佩罗|西柚|葡萄柚|aperol|grapefruit/i, "#f2744f"],
  [/咖啡|可乐|coffee|espresso|cola|kahl/i, "#3b2015"],
  [/黑朗姆|陈年朗姆|苦精|dark rum|aged rum|bitters/i, "#7a3d18"],
  [/干味美思|dry vermouth/i, "#efe3b0"],
  [/味美思|美思|红酒|vermouth|red wine|port/i, "#8e2a22"],
  [/威士忌|波本|黑麦|白兰地|干邑|whisk|bourbon|rye|brandy|cognac/i, "#c4701c"],
  [/红茶|乌龙|普洱|冷泡茶|冰茶|black tea|oolong|iced tea/i, "#b5561a"],
  [/绿茶|茉莉|抹茶|green tea|jasmine|matcha/i, "#c9cf7a"],
  [/橙汁|鲜橙|胡萝卜|orange juice|carrot/i, "#f79a1c"],
  [/桃|peach/i, "#f7b08a"],
  [/菠萝|芒果|百香果|pineapple|mango|passion/i, "#f6d443"],
  [/蜂蜜|橙皮利口|君度|枫糖|焦糖|honey|triple sec|cointreau|maple|caramel/i, "#eda52b"],
  [/姜|ginger/i, "#ecd08a"],
  [/青柠|薄荷|黄瓜|lime|mint|cucumber/i, "#dfe89a"],
  [/柠檬|lemon/i, "#f4e36a"],
  [/椰|牛奶|奶油|燕麦|蛋清|coconut|milk|cream|egg white/i, "#fff8e8"],
  [/起泡|香槟|普罗塞克|sparkling wine|champagne|prosecco|cava/i, "#f6e3a1"],
  [/苹果|apple/i, "#e9c46a"],
  [/糖浆|龙舌兰蜜|syrup|agave/i, "#f3e6c4"],
];
const CLEAR = "#e9f4f2";

const tint = (name: string) => TINTS.find(([pattern]) => pattern.test(name))?.[1] ?? CLEAR;

const TOP_UP = /加满|补满|注满|^(?:to )?top(?: up)?$|to (?:top|fill)|top (?:up|with)/i;

export const isTopUp = (amount: string) => TOP_UP.test(amount.trim());

const ML_PER: [RegExp, number][] = [
  [/^(?:ml|毫升)$/i, 1],
  [/^(?:cl|厘升)$/i, 10],
  [/^(?:oz|盎司)$/i, 30],
  [/^(?:tbsp|tablespoons?|汤匙|大勺)$/i, 15],
  [/^(?:tsp|teaspoons?|barspoons?|茶匙|小勺|吧勺)$/i, 5],
];

/** Millilitres of a measured pour, or null for a slice, a dash or "to top". */
export function pouredMl(item: { amount: string; unit: string | null }): number | null {
  const amount = parseNumericAmount(item.amount);
  const per = ML_PER.find(([pattern]) => pattern.test(item.unit?.trim() ?? ""))?.[1];
  return amount !== null && per !== undefined ? amount * per : null;
}

export interface GlassLayer {
  key: string;
  name: string;
  tint: string;
  /** Top edge and height, in the glass's box. */
  y: number;
  height: number;
  /** Null for "to top": the space is marked, not measured. */
  ml: number | null;
  labelY: number;
}

const LABEL_GAP = 24;

export function glassLayers(
  shape: Pick<GlassShape, "top" | "bottom" | "holds">,
  items: readonly { name: string; amount: string; unit: string | null }[],
): GlassLayer[] {
  const depth = shape.bottom - shape.top;
  const measured = items.flatMap((item, index) => {
    const ml = pouredMl(item);
    return ml ? [{ key: `${index}-${item.name}`, name: item.name, tint: tint(item.name), ml }] : [];
  });
  const toppedWith = items.flatMap((item, index) =>
    isTopUp(item.amount) ? [{ key: `${index}-${item.name}`, name: item.name, tint: tint(item.name) }] : [],
  );

  // A pour bigger than the glass fills it; leave room to show there is something to top it with.
  const total = measured.reduce((sum, item) => sum + item.ml, 0);
  const room = toppedWith.length ? 0.8 : 1;
  const perMl = depth / Math.max(shape.holds, total / room);

  let level = shape.bottom;
  const layers: GlassLayer[] = measured.map((item) => {
    const height = item.ml * perMl;
    level -= height;
    return { ...item, y: level, height, labelY: level + height / 2 };
  });
  // Several top-ups share the space: how it divides is up to whoever pours.
  const open = level - shape.top;
  toppedWith.forEach((item, index) => {
    const height = open / toppedWith.length;
    const y = level - height * (index + 1);
    layers.push({ ...item, ml: null, y, height, labelY: y + height / 2 });
  });

  // Thin layers sit closer together than their names do. Read from the bottom, each name stays above the last.
  for (let i = 1; i < layers.length; i += 1) {
    layers[i].labelY = Math.min(layers[i].labelY, layers[i - 1].labelY - LABEL_GAP);
  }
  return layers;
}

const QUALIFIER = /[（(].*?[）)]|^(?:新鲜的?|鲜榨|鲜|冰镇|现磨|fresh(?:ly squeezed)?|chilled|cold)\s*/gi;

/** "鲜榨柠檬汁（过滤）" → "柠檬汁": short enough to stand beside the glass, and to look for in a step. */
export function shortName(name: string): string {
  const short = name.replace(QUALIFIER, "").trim();
  return short ? short[0].toUpperCase() + short.slice(1) : name;
}
