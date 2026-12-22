"use client";

import { cutoutUrl } from "@/lib/cutout";
import type { Dictionary } from "@/lib/dictionaries";
import type { RecipeView } from "@/lib/domain/recipe";
import type { Mood } from "@/lib/domain/vocabulary";
import { DEFAULT_MOOD, ROOMS } from "@/lib/moods";

/**
 * The drink on one card (1080×1350): its glass standing in its mood's colour,
 * the recipe on paper below. The same two surfaces as the page it came from.
 */
const WIDTH = 1080;
const HEIGHT = 1350;
const PAD = 64;
const ROOM_HEIGHT = 690;
const PAPER = "#fffdf6";
const INK = "#17130f";
const NOTE = "#5d564d";
const RULE = "rgba(23, 19, 15, 0.16)";
const MAX_ROWS = 6;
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
    // Through the optimizer, so it is same-origin and the canvas can be exported.
    image.src = `/_next/image?url=${encodeURIComponent(src)}&w=1080&q=90`;
  });
}

export async function renderShareCard(
  recipe: RecipeView,
  imageUrl: string | null,
  mood: Mood | null,
  dict: Pick<Dictionary, "vocab">,
  publicUrl?: string | null,
): Promise<Blob> {
  const display = `${cssFamily("--font-gloock", "Gloock")}, ${cssFamily("--font-noto-serif-sc", "Noto Serif SC")}, "Songti SC", serif`;
  const sans = `${cssFamily("--font-bricolage", "Bricolage Grotesque")}, "PingFang SC", ${cssFamily("--font-noto-sans-sc", "Noto Sans SC")}, sans-serif`;
  const room = ROOMS[mood ?? DEFAULT_MOOD];
  const cjk = HAS_CJK.test(recipe.name);
  const comma = HAS_CJK.test(dict.vocab.alcohol.none) ? "，" : ", ";

  const rows = recipe.ingredients.map((item) => ({ name: item.name, amount: [item.amount, item.unit].filter(Boolean).join(" ") }));
  const shown = rows.length > MAX_ROWS ? rows.slice(0, MAX_ROWS - 1) : rows;
  const rest = rows.slice(shown.length).map((row) => row.name).join(comma);
  const line = [dict.vocab.alcohol[recipe.alcoholLevel], ...recipe.flavorProfiles.slice(0, 3).map((flavor) => dict.vocab.flavors[flavor]), recipe.servingGlass]
    .filter(Boolean)
    .join(comma);
  const address = publicUrl?.trim() || window.location.host;

  const text = ["MoodShaker", recipe.name, recipe.altName, line, address, rest, ...rows.flatMap((row) => [row.name, row.amount])].join("");
  await Promise.all([`900 88px ${display}`, `400 30px ${display}`, `400 26px ${sans}`, `600 26px ${sans}`].map((font) => document.fonts.load(font, text).catch(() => [])));
  const cut = imageUrl ? await loadImage(cutoutUrl(imageUrl)) : null;
  const image = cut ?? (imageUrl ? await loadImage(imageUrl) : null);

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d")!;
  const right = WIDTH - PAD;
  const inner = right - PAD;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const roomHeight = image ? ROOM_HEIGHT : 150;
  ctx.fillStyle = room.field;
  ctx.fillRect(0, 0, WIDTH, roomHeight);
  if (image) {
    const scale = Math.min((WIDTH - PAD * 4) / image.width, (roomHeight - 64) / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    // Photographs from before the cut-outs are on white; multiplying lets the colour through.
    if (!cut) ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(image, (WIDTH - width) / 2, roomHeight - height, width, height);
    ctx.globalCompositeOperation = "source-over";
  }
  // The bar the glass stands on.
  ctx.fillStyle = INK;
  ctx.fillRect(0, roomHeight, WIDTH, 8);
  ctx.fillStyle = room.ink;
  ctx.font = `400 38px ${display}`;
  ctx.fillText("MoodShaker", PAD, 88);

  // The name takes the largest size at which it stays on one line, or two lines at the smallest.
  ctx.fillStyle = INK;
  let size = cjk ? 92 : 84;
  const nameFont = () => `900 ${size}px ${display}`;
  ctx.font = nameFont();
  while (size > 56 && ctx.measureText(recipe.name).width > inner) {
    size -= 4;
    ctx.font = nameFont();
  }
  let y = roomHeight + 44 + size;
  for (const part of wrap(ctx, recipe.name, inner, 2)) {
    ctx.fillText(part, PAD, y);
    y += size * 1.14;
  }
  ctx.fillStyle = NOTE;
  ctx.font = `400 26px ${sans}`;
  y -= size * 1.14 - 50;
  ctx.fillText(wrap(ctx, line, inner, 1)[0] ?? "", PAD, y);

  const bottom = HEIGHT - 96;
  const lines = shown.length + (rest ? 1 : 0);
  const step = Math.min(62, (bottom - y - 12) / Math.max(1, lines));
  for (const row of shown) {
    y += step;
    ctx.textAlign = "right";
    ctx.fillStyle = INK;
    ctx.font = `400 34px ${display}`;
    const amountWidth = ctx.measureText(row.amount).width;
    ctx.fillText(row.amount, right, y);
    ctx.textAlign = "left";
    ctx.font = `400 27px ${sans}`;
    ctx.fillText(wrap(ctx, row.name, inner - amountWidth - 40, 1)[0] ?? "", PAD, y);
    ctx.fillStyle = RULE;
    ctx.fillRect(PAD, y + step * 0.27, inner, 1.5);
  }
  if (rest) {
    ctx.fillStyle = NOTE;
    ctx.font = `400 25px ${sans}`;
    ctx.fillText(wrap(ctx, `+ ${rest}`, inner, 1)[0] ?? "", PAD, y + step);
  }

  ctx.fillStyle = NOTE;
  ctx.font = `400 24px ${sans}`;
  ctx.fillText(wrap(ctx, address, inner, 1)[0] ?? "", PAD, HEIGHT - 44);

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
