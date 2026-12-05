"use client";

import type { Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe";
import type { Mood } from "@/lib/domain/vocabulary";
import { spiritAndStrengthLabels } from "@/lib/measures";
import { moodColor } from "@/lib/moods";

/**
 * V2 Take-Home Tasting Card (1080×1350): Nocturnal Obsidian Lounge frame
 * housing a back-lit arched museum alcove around the cocktail, paired with
 * Cormorant Garamond / Noto Serif SC editorial typography and clean tabular
 * ingredient proportions.
 */

const WIDTH = 1080;
const HEIGHT = 1350;
const PAD = 60;
const NIGHT = "#0e0d0b";
const IVORY = "#f5f1e8";
const IVORY_2 = "rgba(245, 241, 232, 0.68)";
const IVORY_RULE = "rgba(245, 241, 232, 0.14)";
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

function archPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const archR = Math.min(w / 2, 260);
  const footR = 28;
  ctx.beginPath();
  ctx.moveTo(x, y + archR);
  ctx.arcTo(x, y, x + archR, y, archR);
  ctx.lineTo(x + w - archR, y);
  ctx.arcTo(x + w, y, x + w, y + archR, archR);
  ctx.lineTo(x + w, y + h - footR);
  ctx.arcTo(x + w, y + h, x + w - footR, y + h, footR);
  ctx.lineTo(x + footR, y + h);
  ctx.arcTo(x, y + h, x, y + h - footR, footR);
  ctx.closePath();
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export async function renderShareCard(
  recipe: RecipeView,
  imageUrl: string | null,
  mood: Mood | null,
  dict: Pick<Dictionary, "vocab"> & { detail?: Pick<Dictionary["detail"], "stamp">; gallery?: Pick<Dictionary["gallery"], "stamp"> },
  publicUrl?: string | null,
): Promise<Blob> {
  const serif = `${cssFamily("--font-cormorant", "Georgia")}, ${cssFamily("--font-noto-serif-sc", "serif")}, Georgia, serif`;
  const sans = `${cssFamily("--font-jakarta", "Helvetica")}, ${cssFamily("--font-noto-sans-sc", "sans-serif")}, sans-serif`;
  const mono = `${cssFamily("--font-mono", "ui-monospace")}, ui-monospace, monospace`;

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
    .join("  ·  ");
  const glassLabel = recipe.servingGlass || "";
  const moodHex = moodColor(mood);

  const allText = [
    "MoodShaker",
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
    `500 64px ${serif}`,
    `italic 400 32px ${serif}`,
    `500 28px ${serif}`,
    `500 26px ${sans}`,
    `400 24px ${sans}`,
    `500 22px ${mono}`,
  ];
  await Promise.all(fonts.map((font) => document.fonts.load(font, allText).catch(() => [])));
  const image = imageUrl ? await loadImage(imageUrl) : null;

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d")!;

  // 1. Nocturnal obsidian backdrop with subtle ambient mood wash
  ctx.fillStyle = NIGHT;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const roomGlow = ctx.createRadialGradient(WIDTH / 2, 360, 40, WIDTH / 2, 360, 560);
  roomGlow.addColorStop(0, hexToRgba(moodHex, 0.24));
  roomGlow.addColorStop(1, hexToRgba(moodHex, 0));
  ctx.fillStyle = roomGlow;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Top header
  ctx.textBaseline = "middle";
  ctx.strokeStyle = "rgba(245, 241, 232, 0.28)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(PAD + 14, 56, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = moodHex;
  ctx.beginPath();
  ctx.arc(PAD + 14, 56, 5.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = "left";
  ctx.fillStyle = IVORY;
  ctx.font = `500 28px ${serif}`;
  ctx.fillText("MoodShaker", PAD + 40, 57);

  ctx.textAlign = "right";
  ctx.fillStyle = IVORY_2;
  ctx.font = `400 22px ${sans}`;
  ctx.fillText(wrap(ctx, specLine, 540, 1)[0] ?? "", WIDTH - PAD, 57);

  // 2. Glowing Arched Museum Alcove
  const archW = 540;
  const archX = (WIDTH - archW) / 2;
  const archY = 104;
  const archH = image ? 560 : 80;

  if (image) {
    ctx.save();
    archPath(ctx, archX, archY, archW, archH);
    ctx.clip();

    const alcoveGrad = ctx.createRadialGradient(
      WIDTH / 2,
      archY + archH * 0.44,
      30,
      WIDTH / 2,
      archY + archH * 0.44,
      archW * 0.65,
    );
    alcoveGrad.addColorStop(0, "#ffffff");
    alcoveGrad.addColorStop(0.58, hexToRgba(moodHex, 0.26));
    alcoveGrad.addColorStop(1, "#ebe4d8");
    ctx.fillStyle = "#f8f5ee";
    ctx.fillRect(archX, archY, archW, archH);
    ctx.fillStyle = alcoveGrad;
    ctx.fillRect(archX, archY, archW, archH);

    const padInner = 42;
    const boxW = archW - padInner * 2;
    const boxH = archH - padInner * 2;
    const scale = Math.min(boxW / image.width, boxH / image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(image, (WIDTH - w) / 2, archY + (archH - h) / 2, w, h);
    ctx.globalCompositeOperation = "source-over";
    ctx.restore();

    ctx.strokeStyle = "rgba(245, 241, 232, 0.2)";
    ctx.lineWidth = 2;
    archPath(ctx, archX, archY, archW, archH);
    ctx.stroke();
  }

  // 3. Editorial Typography & Open-Air Ledger below the Arch
  const innerLeft = PAD;
  const innerRight = WIDTH - PAD;
  const innerW = innerRight - innerLeft;

  let y = image ? archY + archH + 74 : 210;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "center";
  ctx.fillStyle = IVORY;
  ctx.font = `500 62px ${serif}`;
  const titleLines = wrap(ctx, recipe.name, innerW, 2);
  for (const line of titleLines) {
    ctx.fillText(line, WIDTH / 2, y);
    y += 70;
  }

  if (recipe.altName && recipe.altName !== recipe.name) {
    ctx.fillStyle = IVORY_2;
    ctx.font = HAS_CJK.test(recipe.altName) ? `400 24px ${sans}` : `italic 400 32px ${serif}`;
    ctx.fillText(wrap(ctx, recipe.altName, innerW, 1)[0] ?? "", WIDTH / 2, y - 16);
    y += 22;
  }

  if (flavorLine) {
    ctx.fillStyle = moodHex;
    ctx.font = `500 20px ${sans}`;
    ctx.fillText(wrap(ctx, flavorLine, innerW, 1)[0] ?? "", WIDTH / 2, y + 6);
    y += 30;
  }

  // Hairline rule
  ctx.strokeStyle = IVORY_RULE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(innerLeft, y);
  ctx.lineTo(innerRight, y);
  ctx.stroke();
  y += 46;

  // Clean tabular ingredients ledger
  const formattedAmounts = ingredients.map((item) => [item.amount, item.unit].filter(Boolean).join(" "));
  const amountFontFor = (value: string) => (HAS_CJK.test(value) ? `500 24px ${sans}` : `500 24px ${mono}`);

  for (let i = 0; i < ingredients.length; i += 1) {
    const item = ingredients[i];
    const amount = formattedAmounts[i];

    ctx.textAlign = "right";
    ctx.fillStyle = IVORY_2;
    ctx.font = amountFontFor(amount);
    const amtW = Math.min(260, ctx.measureText(amount).width);
    ctx.fillText(amount, innerRight, y);

    ctx.textAlign = "left";
    ctx.fillStyle = IVORY;
    ctx.font = `400 25px ${sans}`;
    const nameText = wrap(ctx, item.name, innerW - amtW - 36, 1)[0] ?? "";
    ctx.fillText(nameText, innerLeft, y);

    if (i < ingredients.length - 1) {
      ctx.strokeStyle = "rgba(245, 241, 232, 0.08)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(innerLeft, y + 17);
      ctx.lineTo(innerRight, y + 17);
      ctx.stroke();
    }

    y += 48;
  }

  // Editorial tasting note filling lower space gracefully when room permits
  const footY = HEIGHT - PAD;
  if (recipe.description && footY - 82 - y >= 48) {
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(245, 241, 232, 0.56)";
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
  ctx.strokeStyle = IVORY_RULE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(innerLeft, footY - 36);
  ctx.lineTo(innerRight, footY - 36);
  ctx.stroke();

  ctx.textAlign = "right";
  ctx.fillStyle = IVORY;
  ctx.font = `400 22px ${sans}`;
  if (glassLabel) {
    ctx.fillText(wrap(ctx, glassLabel, innerW * 0.45, 1)[0] ?? "", innerRight, footY);
  }

  ctx.textAlign = "left";
  ctx.fillStyle = IVORY_2;
  ctx.font = `400 21px ${mono}`;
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
