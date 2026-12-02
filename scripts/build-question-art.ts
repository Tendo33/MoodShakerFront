/**
 * Shoots the still lifes on the questionnaire's answers: a glass for each
 * strength, the kit for each skill, a drink for each style and an unlabelled
 * bottle for each spirit. Lit and cut out like the drinks (see DESIGN.md,
 * Pictures), on a real alpha channel so they sit on the card's paper.
 *
 *   pnpm art:build                 # every picture
 *   pnpm art:build strength-none   # only the named ones
 *
 * Needs IMAGE_* in the environment. The output is committed.
 */
import { mkdirSync } from "node:fs";
import sharp from "sharp";
import { generateImage } from "../lib/ai/provider";
import { preparePhotograph } from "../lib/image-levels";

const SUBJECTS: Record<string, string> = {
  "strength-none":
    "one tall slim highball of sparkling alcohol-free cooler, pale cucumber green, lively with fine bubbles, clear ice, a thin cucumber ribbon and a sprig of mint",
  "strength-light":
    "one large stemmed wine glass of a pale peach spritz, fizzing gently, clear ice, a thin orange wheel",
  "strength-medium":
    "one coupe glass of a balanced rosy amber sour with a fine white foam head, a single dried rose petal on the foam",
  "strength-strong":
    "one heavy crystal rocks glass with two fingers of deep amber spirit over one large perfectly clear ice cube, a twist of orange peel",
  "skill-beginner":
    "one empty tall highball glass, a halved lime and a small bottle of tonic water without a label, grouped closely: no bar tools at all",
  "skill-intermediate":
    "one polished stainless steel cobbler shaker and a double steel jigger beside it, grouped closely",
  "skill-advanced":
    "one cut-crystal mixing glass with a long twisted gold bar spoon standing in it and a tiny dasher bottle of bitters without a label tucked right beside it, a gold hawthorne strainer leaning against the glass, a tight compact group that is taller than it is wide",
  "style-classic":
    "one chilled stemmed martini glass of a crystal clear dry martini with a single green olive on a cocktail pick",
  "style-creative":
    "one unusual faceted glass of a layered cocktail shifting from violet to electric pink, an edible viola flower floating on top, a few fine bubbles",
  "spirit-gin": "one elegant tall clear glass bottle of gin with a juniper-blue tint, no label, a cork stopper",
  "spirit-vodka": "one slim tall bottle of vodka in dark smoke-grey glass, the clear vodka inside catching bright highlights, crisp bright glass edges, a heavy polished silver cap and collar, no label",
  "spirit-rum": "one squat round glass bottle of golden dark rum, no label, a wooden cork stopper",
  "spirit-tequila": "one tall square-shouldered clear glass bottle of pale gold tequila, no label, a black stopper",
  "spirit-whiskey": "one heavy square glass bottle of amber whiskey, no label, a wooden stopper",
  "spirit-brandy": "one round-bellied glass decanter of deep copper brandy, no label, a glass stopper",
  "spirit-sparkling": "one broad-shouldered dark green magnum bottle of sparkling wine with a wire cage and gold foil around the neck, no label",
};

function prompt(subject: string) {
  return `Editorial still life, lit like a luxury drinks campaign, on a seamless pure white (#FFFFFF) background: ${subject}.

Shot on a 100mm lens at f/8, everything tack-sharp, a slightly elevated three-quarter view, centred and small enough to leave a wide white margin on every side: nothing comes within a sixth of the frame's edge. Liquids are luminous and backlit, glass edges crisp and bright, true colours, fresh and exact, placed with a food stylist's care.

Seamless pure white from edge to edge, a cut-out on a white page: no table, no surface, no horizon, no gradient, no vignette, no cast shadow, no reflection underneath, no halo. No props beyond what is described, no hands, no text, no labels, no logos.`;
}

async function shoot(name: string) {
  const source = await fetch(await generateImage(prompt(SUBJECTS[name])));
  const prepared = await preparePhotograph(Buffer.from(await source.arrayBuffer()));
  await sharp(prepared).resize({ width: 640 }).webp({ quality: 80, alphaQuality: 92 }).toFile(`public/questions/${name}.webp`);
  console.log(`✓ ${name}`);
}

async function main() {
  mkdirSync("public/questions", { recursive: true });
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SUBJECTS);
  const queue = [...names];
  const failed: string[] = [];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let name = queue.shift(); name; name = queue.shift()) {
        if (!SUBJECTS[name]) throw new Error(`Unknown picture: ${name}`);
        await shoot(name).catch((error) => {
          failed.push(name);
          console.error(`✗ ${name}: ${error instanceof Error ? error.message : error}`);
        });
      }
    }),
  );
  if (failed.length) {
    console.error(`Failed: ${failed.join(" ")}`);
    process.exitCode = 1;
  }
}

void main();
