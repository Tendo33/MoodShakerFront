"use client";

import type { Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe";
import type { Mood } from "@/lib/domain/vocabulary";
import { spiritAndStrengthLabels } from "@/lib/measures";
import { moodColor, moodDot } from "@/lib/moods";

/**
 * COSMOS BAR Optical Share Card (1080×1350): pure daylight white (#ffffff),
 * luminous rounded optical paper specimen bay framing the multiply-blended
 * cocktail, geometric neo-grotesque typography, and tabular recipe specs.
 */

const WIDTH = 1080;
const HEIGHT = 1350;
const PAD = 64;
const PAPER = "#fcfbf9";
const INK = "#121210";
const NOTE = "#62605b";
const RULE = "rgba(18, 18, 16, 0.085)";
const HAS_CJK = /[\u3000-\u9fff\uf900-\ufaff]/;

function cssFamily(variable: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  return value || fallback;
}

function tokenize(text: string): string[] {
  const out: string[] = [];
  for (const segment of text.split(/(\s+)/)) {
    if (!segment) continue;
    if (HAS_CJK.test(segment)) {
      for (const ch of Array.from(segment)) out.push(ch);
    } else {
      out.push(segment);
    }
  }
  return out;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const tokens = tokenize(text);
  const lines: string[] = [];
  let line = "";

  for (const token of tokens) {
    const candidate = line + token;
    if (ctx.measureText(candidate).width <= maxWidth || line === "") {
      line = candidate;
    } else {
      lines.push(line.trimEnd());
      line = token.trimStart();
    }
  }
  if (line) lines.push(line.trimEnd());

  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    kept[maxLines - 1] = `${last}…`;
    return kept;
  }
  return lines;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = `/_next/image?url=${encodeURIComponent(src)}&w=1080&q=75`;
  });
}

export async function renderShareCard(
  recipe: RecipeView,
  imageUrl: string | null,
  mood: Mood | null,
  dict: Pick<Dictionary, "vocab"> & { detail?: Pick<Dictionary["detail"], "stamp">; gallery?: Pick<Dictionary["gallery"], "stamp"> },
  publicUrl?: string | null,
): Promise<Blob> {
  const serif = `${cssFamily("--font-cormorant", "Cormorant Garamond")}, ${cssFamily("--font-noto-serif-sc", "Noto Serif SC")}, "Songti SC", Georgia, serif`;
  const sans = `${cssFamily("--font-inter", "Inter")}, "PingFang SC", ${cssFamily("--font-noto-sans-sc", "Noto Sans SC")}, sans-serif`;
  const mono = `${cssFamily("--font-ticket", "JetBrains Mono")}, ui-monospace, monospace`;

  const ingredients = recipe.ingredients.slice(0, 6);
  const address = publicUrl?.trim() || null;
  const spiritSpec =
    recipe.baseSpirit === "other"
      ? [recipe.ingredients[0]?.name ?? "", dict.vocab.alcohol[recipe.alcoholLevel]].filter(Boolean)
      : spiritAndStrengthLabels(recipe.baseSpirit, recipe.alcoholLevel, dict.vocab.spirits, dict.vocab.alcohol);
  const specLine = Array.from(new Set([...spiritSpec, recipe.timeRequired].filter(Boolean))).join(" · ");
  const flavorLine = recipe.flavorProfiles
    .slice(0, 3)
    .map((flavor) => dict.vocab.flavors[flavor])
    .filter(Boolean)
    .join(" · ");
  const glassLabel = recipe.servingGlass || "";
  const moodHex = moodColor(mood);

  const allText = [
    "MOODSHAKER",
    recipe.name,
    recipe.altName,
    recipe.description,
    specLine,
    flavorLine,
    glassLabel,
    address ?? "",
    ...ingredients.map((item) => `${item.amount}${item.unit ?? ""}${item.name}`),
  ].join("");

  const fonts = [
    `500 58px ${serif}`,
    `600 22px ${sans}`,
    `500 24px ${sans}`,
    `400 22px ${sans}`,
    `400 22px ${mono}`,
  ];
  await Promise.all(fonts.map((font) => document.fonts.load(font, allText).catch(() => [])));
  const image = imageUrl ? await loadImage(imageUrl) : null;

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d")!;

  // 1. COSMOS BAR Pure White Canvas
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Top Header — 6px chromatic mood dot
  ctx.textBaseline = "middle";
  ctx.fillStyle = moodDot(mood);
  ctx.beginPath();
  ctx.arc(PAD + 8, 56, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = "left";
  ctx.fillStyle = INK;
  ctx.font = `600 21px ${sans}`;
  ctx.fillText("MOODSHAKER", PAD + 30, 57);

  ctx.textAlign = "right";
  ctx.fillStyle = NOTE;
  ctx.font = `400 20px ${sans}`;
  ctx.fillText(wrap(ctx, specLine, 540, 1)[0] ?? "", WIDTH - PAD, 57);

  // 2. Sharp Mineral Pigment Bay
  const bayX = PAD;
  const bayY = 98;
  const bayW = WIDTH - PAD * 2;
  const bayH = image ? 548 : 80;

  if (image) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(bayX, bayY, bayW, bayH);
    ctx.clip();

    ctx.fillStyle = moodHex;
    ctx.fillRect(bayX, bayY, bayW, bayH);

    const glow = ctx.createRadialGradient(
      WIDTH / 2,
      bayY + bayH * 0.45,
      20,
      WIDTH / 2,
      bayY + bayH * 0.45,
      bayW * 0.5,
    );
    glow.addColorStop(0, "rgba(255, 255, 255, 0.22)");
    glow.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(bayX, bayY, bayW, bayH);

    const padInner = 48;
    const boxW = bayW - padInner * 2;
    const boxH = bayH - padInner * 2;
    const scale = Math.min(boxW / image.width, boxH / image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(image, (WIDTH - w) / 2, bayY + (bayH - h) / 2, w, h);
    ctx.globalCompositeOperation = "source-over";
    ctx.restore();
  }

  // 3. Editorial Serif Title & Hairline Ingredient Ledger
  const innerLeft = PAD;
  const innerRight = WIDTH - PAD;
  const innerW = innerRight - innerLeft;

  let y = image ? bayY + bayH + 74 : 210;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillStyle = INK;
  ctx.font = `500 58px ${serif}`;
  const titleLines = wrap(ctx, recipe.name, innerW, 2);
  for (const line of titleLines) {
    ctx.fillText(line, innerLeft, y);
    y += 68;
  }

  if (recipe.altName && recipe.altName !== recipe.name) {
    ctx.fillStyle = NOTE;
    ctx.font = `400 23px ${sans}`;
    ctx.fillText(wrap(ctx, recipe.altName, innerW, 1)[0] ?? "", innerLeft, y - 14);
    y += 18;
  }

  if (flavorLine) {
    ctx.fillStyle = NOTE;
    ctx.font = `400 20px ${sans}`;
    ctx.fillText(wrap(ctx, flavorLine, innerW, 1)[0] ?? "", innerLeft, y + 8);
    y += 34;
  }

  ctx.strokeStyle = RULE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(innerLeft, y);
  ctx.lineTo(innerRight, y);
  ctx.stroke();
  y += 46;

  const formattedAmounts = ingredients.map((item) => [item.amount, item.unit].filter(Boolean).join(" "));
  for (let i = 0; i < ingredients.length; i += 1) {
    const item = ingredients[i];
    const amount = formattedAmounts[i];

    ctx.textAlign = "right";
    ctx.fillStyle = NOTE;
    ctx.font = `400 22px ${mono}`;
    const amtW = Math.min(260, ctx.measureText(amount).width);
    ctx.fillText(amount, innerRight, y);

    ctx.textAlign = "left";
    ctx.fillStyle = INK;
    ctx.font = `500 24px ${sans}`;
    const nameText = wrap(ctx, item.name, innerW - amtW - 36, 1)[0] ?? "";
    ctx.fillText(nameText, innerLeft, y);

    if (i < ingredients.length - 1) {
      ctx.strokeStyle = RULE;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(innerLeft, y + 17);
      ctx.lineTo(innerRight, y + 17);
      ctx.stroke();
    }

    y += 48;
  }

  const footY = HEIGHT - PAD;
  if (recipe.description && footY - 82 - y >= 48) {
    ctx.textAlign = "left";
    ctx.fillStyle = NOTE;
    ctx.font = `400 22px ${sans}`;
    const descLines = wrap(ctx, recipe.description, innerW, 2);
    const blockH = descLines.length * 32;
    let descY = Math.min(y + 28, footY - 58 - blockH);
    for (const line of descLines) {
      ctx.fillText(line, innerLeft, descY);
      descY += 32;
    }
  }

  // Footer colophon
  ctx.strokeStyle = RULE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(innerLeft, footY - 36);
  ctx.lineTo(innerRight, footY - 36);
  ctx.stroke();

  ctx.textAlign = "right";
  ctx.fillStyle = INK;
  ctx.font = `500 21px ${sans}`;
  if (glassLabel) {
    ctx.fillText(wrap(ctx, glassLabel, innerW * 0.45, 1)[0] ?? "", innerRight, footY);
  }

  ctx.textAlign = "left";
  ctx.fillStyle = NOTE;
  ctx.font = `400 20px ${mono}`;
  ctx.fillText(wrap(ctx, address ?? "moodshaker.de", innerW * 0.52, 1)[0] ?? "", innerLeft, footY);

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Canvas export failed"))), "image/png"),
  );
}

/** Native share sheet where files can be shared (mostly mobile), a download otherwise. Returns false if cancelled. */
export async function deliverCard(blob: Blob, filename: string, title: string): Promise<boolean> {
  const file = new File([blob], filename, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return false;
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
