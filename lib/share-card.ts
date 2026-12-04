"use client";

import type { Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe";
import type { Mood } from "@/lib/domain/vocabulary";
import { moodColor } from "@/lib/moods";

/**
 * The take-home card: the drink as a specimen on its mood's colour above a
 * torn bone-paper order slip carrying its display title, dotted ingredient
 * leaders, and vermilion stamp. Drawn on canvas so the output is exact.
 */

const WIDTH = 1080;
const HEIGHT = 1350;
const MARGIN = 64;
const INK = "#1a1815";
const NOTE = "#6b675f";
const BONE = "#fbf9f4";
const BRAND = "#c2402f";
const RULE = "rgba(26, 24, 21, 0.14)";
const RULE_STRONG = "rgba(26, 24, 21, 0.72)";
const HAS_CJK = /[\u3000-\u9fff\uf900-\ufaff]/;

function cssFamily(variable: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  return value || fallback;
}

/** Splits Latin runs on spaces and CJK characters individually so mixed-script titles wrap cleanly. */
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
    // Through the same-origin image optimizer, so the canvas is never tainted by CORS.
    // q must be one of images.qualities (Next's default allows only 75).
    image.src = `/_next/image?url=${encodeURIComponent(src)}&w=1080&q=75`;
  });
}

function drawPerforatedEdge(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, radius: number, step: number) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let cx = x + step / 2; cx < x + width; cx += step) {
    ctx.lineTo(cx - radius, y);
    ctx.arc(cx, y, radius, Math.PI, 0, true);
  }
  ctx.lineTo(x + width, y);
  ctx.lineTo(x + width, y + radius * 2);
  ctx.lineTo(x, y + radius * 2);
  ctx.closePath();
  ctx.fillStyle = BONE;
  ctx.fill();
  ctx.restore();
}

export async function renderShareCard(
  recipe: RecipeView,
  imageUrl: string | null,
  mood: Mood | null,
  dict: Pick<Dictionary, "vocab"> & { detail?: Pick<Dictionary["detail"], "stamp">; gallery?: Pick<Dictionary["gallery"], "stamp"> },
  publicUrl?: string | null,
): Promise<Blob> {
  const display = `${cssFamily("--font-bodoni", "Georgia")}, ${cssFamily("--font-noto-serif-sc", "serif")}, serif`;
  const sans = `${cssFamily("--font-hanken", "Helvetica")}, ${cssFamily("--font-noto-sans-sc", "sans-serif")}, sans-serif`;
  const mono = `${cssFamily("--font-mono", "ui-monospace")}, ui-monospace, monospace`;

  const ingredients = recipe.ingredients.slice(0, 5);
  const address = publicUrl?.trim() || null;
  const stampText = dict.detail?.stamp ?? dict.gallery?.stamp ?? "POURED";
  // "other" is a menu filter, not a spirit to print on a slip (DESIGN.md).
  const spiritLabel =
    recipe.baseSpirit === "other"
      ? (recipe.ingredients[0]?.name ?? "")
      : dict.vocab.spirits[recipe.baseSpirit];
  const specLine = [spiritLabel, dict.vocab.alcohol[recipe.alcoholLevel]].filter(Boolean).join(" · ");
  const glassLabel = recipe.servingGlass || "";

  const allText = [
    "MOODSHAKER",
    recipe.name,
    recipe.altName,
    specLine,
    glassLabel,
    address ?? "",
    stampText,
    ...ingredients.map((item) => `${item.amount}${item.unit ?? ""}${item.name}`),
  ].join("");

  const fonts = [
    `600 68px ${display}`,
    `500 28px ${sans}`,
    `400 28px ${sans}`,
    `500 24px ${sans}`,
    `500 24px ${mono}`,
    `400 24px ${mono}`,
  ];
  await Promise.all(fonts.map((font) => document.fonts.load(font, allText).catch(() => [])));
  const image = imageUrl ? await loadImage(imageUrl) : null;

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d")!;

  // 1. Mood field background (full card)
  ctx.fillStyle = moodColor(mood);
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // 2. Drink specimen multiplied onto the mood field (when absent, lift the slip to fill the card evenly)
  const slipTop = image ? 620 : 140;
  if (image) {
    const padTop = 44;
    const boxH = slipTop - padTop - 28;
    const boxW = WIDTH - MARGIN * 2;
    const scale = Math.min(boxW / image.width, boxH / image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(image, (WIDTH - w) / 2, padTop + (boxH - h) / 2, w, h);
    ctx.globalCompositeOperation = "source-over";
  }

  // 3. Bone-paper printed order slip with perforated bottom edge
  const slipX = 44;
  const slipW = WIDTH - slipX * 2;
  const slipBottom = image ? HEIGHT - 44 : Math.min(HEIGHT - 44, slipTop + 780);
  const slipH = slipBottom - slipTop;

  ctx.save();
  ctx.shadowColor = "rgba(26, 24, 21, 0.16)";
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = BONE;
  ctx.fillRect(slipX, slipTop, slipW, slipH - 12);
  ctx.restore();

  drawPerforatedEdge(ctx, slipX, slipBottom - 12, slipW, 7, 22);

  const innerLeft = slipX + 48;
  const innerRight = slipX + slipW - 48;
  const innerW = innerRight - innerLeft;

  // Slip header bar (MOODSHAKER + spirit / alcohol meta)
  let y = slipTop + 56;
  ctx.fillStyle = NOTE;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.font = `500 24px ${mono}`;
  ctx.letterSpacing = "2px";
  ctx.fillText("MOODSHAKER", innerLeft, y);

  ctx.textAlign = "right";
  ctx.font = `400 24px ${sans}`;
  ctx.letterSpacing = "0px";
  ctx.fillText(wrap(ctx, specLine, innerW - 240, 1)[0] ?? "", innerRight, y);

  ctx.strokeStyle = RULE_STRONG;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerLeft, y + 20);
  ctx.lineTo(innerRight, y + 20);
  ctx.stroke();

  // Display title + altName (reserving right corner for the vermilion stamp)
  y += 98;
  ctx.textAlign = "left";
  ctx.fillStyle = INK;
  ctx.font = `600 68px ${display}`;
  const titleLines = wrap(ctx, recipe.name, innerW - 210, 2);
  for (const line of titleLines) {
    ctx.fillText(line, innerLeft, y);
    y += 78;
  }

  // Rotated vermilion stamp on the upper-right of the slip (Chinese stays in sans per DESIGN.md)
  const stampIsCjk = HAS_CJK.test(stampText);
  const stampLabel = stampIsCjk ? stampText : stampText.toUpperCase();
  ctx.save();
  ctx.translate(innerRight - 88, slipTop + 136);
  ctx.rotate((-8 * Math.PI) / 180);
  ctx.font = stampIsCjk ? `500 24px ${sans}` : `500 24px ${mono}`;
  ctx.letterSpacing = stampIsCjk ? "1px" : "3px";
  const stampW = ctx.measureText(stampLabel).width + 32;
  const stampH = 46;
  ctx.strokeStyle = BRAND;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.86;
  ctx.strokeRect(-stampW / 2, -stampH / 2, stampW, stampH);
  ctx.fillStyle = BRAND;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(stampLabel, 1, 1);
  ctx.restore();
  ctx.letterSpacing = "0px";

  if (recipe.altName) {
    ctx.fillStyle = NOTE;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = `400 28px ${sans}`;
    ctx.fillText(wrap(ctx, recipe.altName, innerW - 200, 1)[0] ?? "", innerLeft, y - 22);
    y += 28;
  } else {
    y += 8;
  }

  // Divider above ingredients
  ctx.strokeStyle = RULE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(innerLeft, y);
  ctx.lineTo(innerRight, y);
  ctx.stroke();
  y += 48;

  // Dynamically measured ingredient rows with dotted printed leaders (zero overlap)
  const formattedAmounts = ingredients.map((item) => [item.amount, item.unit].filter(Boolean).join(" "));
  const amountFontFor = (value: string) => (HAS_CJK.test(value) ? `500 26px ${sans}` : `500 25px ${mono}`);
  const maxAmountW = Math.min(
    300,
    Math.max(
      120,
      ...formattedAmounts.map((amt) => {
        ctx.font = amountFontFor(amt);
        return ctx.measureText(amt).width + 24;
      }),
    ),
  );

  for (let i = 0; i < ingredients.length; i += 1) {
    const item = ingredients[i];
    const amount = formattedAmounts[i];

    ctx.textAlign = "left";
    ctx.fillStyle = INK;
    ctx.font = `500 28px ${sans}`;
    const nameText = wrap(ctx, item.name, innerW - maxAmountW - 40, 1)[0] ?? "";
    const nameW = ctx.measureText(nameText).width;
    ctx.fillText(nameText, innerLeft, y);

    ctx.textAlign = "right";
    ctx.fillStyle = NOTE;
    ctx.font = amountFontFor(amount);
    const amtW = ctx.measureText(amount).width;
    ctx.fillText(amount, innerRight, y);

    const dotStart = innerLeft + nameW + 14;
    const dotEnd = innerRight - amtW - 14;
    if (dotEnd - dotStart > 16) {
      ctx.save();
      ctx.strokeStyle = "rgba(26, 24, 21, 0.28)";
      ctx.lineWidth = 2;
      ctx.setLineDash([2, 8]);
      ctx.beginPath();
      ctx.moveTo(dotStart, y - 7);
      ctx.lineTo(dotEnd, y - 7);
      ctx.stroke();
      ctx.restore();
    }

    y += 50;
  }

  // Footer colophon: measure glass width dynamically so address and glass never overlap
  const footY = slipBottom - 44;
  ctx.strokeStyle = RULE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(innerLeft, footY - 36);
  ctx.lineTo(innerRight, footY - 36);
  ctx.stroke();

  const glassFont = HAS_CJK.test(glassLabel) ? `500 24px ${sans}` : `500 24px ${mono}`;
  ctx.font = glassFont;
  const glassW = glassLabel ? Math.min(innerW * 0.42, ctx.measureText(glassLabel).width) : 0;

  ctx.textAlign = "right";
  ctx.fillStyle = INK;
  if (glassLabel) {
    ctx.fillText(wrap(ctx, glassLabel, innerW * 0.42, 1)[0] ?? "", innerRight, footY);
  }

  ctx.textAlign = "left";
  ctx.fillStyle = NOTE;
  ctx.font = `400 24px ${mono}`;
  const footLeft = address ?? "moodshaker.de";
  const addrMaxW = Math.max(200, innerW - glassW - (glassW > 0 ? 28 : 0));
  ctx.fillText(wrap(ctx, footLeft, addrMaxW, 1)[0] ?? "", innerLeft, footY);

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
