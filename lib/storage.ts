import "server-only";

import { createHash } from "node:crypto";
import { AwsClient } from "aws4fetch";
import sharp from "sharp";
import { cutoutUrl } from "@/lib/cutout";
import { cutForField, whitenBackgroundRaw } from "@/lib/image-levels";

/**
 * Generated images are transcoded to WebP and stored in R2. SiliconFlow hands
 * back a short-lived URL. An OpenAI-compatible provider may hand back that kind
 * of URL or base64, which `generateImage` turns into a data URL and this module
 * reads without a second request. Keys are content-addressed, which is what
 * makes the immutable Cache-Control safe: a regenerated image gets a new URL.
 */

const FETCH_TIMEOUT_MS = 15_000;
const MAX_SOURCE_BYTES = 10 * 1024 * 1024;
/** One try at an upload or a delete. These are a few hundred kilobytes at most. */
const R2_TIMEOUT_MS = 10_000;
const R2_ATTEMPTS = 11;
/** No new try is started after this long. */
const R2_PATIENCE_MS = 60_000;

// sharp keeps up to 50 MB of decoded pictures for reuse, and no picture is ever processed twice here.
sharp.cache(false);

export class StorageError extends Error {
  constructor(
    readonly stage: "config" | "fetch" | "process" | "upload",
    message: string,
  ) {
    super(message);
    this.name = "StorageError";
  }
}

interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  publicBaseUrl: string;
}

function readConfig(): R2Config {
  const values = {
    accountId: process.env.R2_ACCOUNT_ID,
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    bucket: process.env.R2_BUCKET,
    publicBaseUrl: process.env.R2_PUBLIC_BASE_URL,
  };
  const missing = Object.entries(values).filter(([, value]) => !value?.trim());
  if (missing.length > 0) {
    throw new StorageError("config", `R2 is not configured: ${missing.map(([k]) => k).join(", ")}`);
  }
  return { ...(values as R2Config), publicBaseUrl: values.publicBaseUrl!.replace(/\/+$/, "") };
}

let client: { config: R2Config; aws: AwsClient } | null = null;

function getClient() {
  const config = readConfig();
  if (!client || client.config.accessKeyId !== config.accessKeyId || client.config.bucket !== config.bucket) {
    client = {
      config,
      aws: new AwsClient({
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
        service: "s3",
        region: "auto",
      }),
    };
  }
  return client;
}

function objectUrl(config: R2Config, key: string): string {
  return `https://${config.accountId}.r2.cloudflarestorage.com/${config.bucket}/${key}`;
}

/** The image provider's delivery hosts (SiliconFlow serves results from these OSS buckets). */
const DEFAULT_SOURCE_HOSTS = [
  "s3.siliconflow.cn",
  "bizyair-prod.oss-cn-shanghai.aliyuncs.com",
  "sc-maas.oss-cn-shanghai.aliyuncs.com",
];

/** Only hosts we expect the image provider to hand back. The URL never comes from a user. */
function isAllowedSourceUrl(raw: string): boolean {
  const hosts = new Set(DEFAULT_SOURCE_HOSTS);
  for (const host of (process.env.IMAGE_FETCH_HOST_ALLOWLIST ?? "").split(",")) {
    if (host.trim()) hosts.add(host.trim());
  }
  try {
    if (process.env.IMAGE_API_URL) hosts.add(new URL(process.env.IMAGE_API_URL).hostname);
    const url = new URL(raw);
    return url.protocol === "https:" && hosts.has(url.hostname);
  } catch {
    return false;
  }
}

/** `generateImage` builds this when the provider returns `b64_json` instead of a URL. */
const DATA_IMAGE_URL = /^data:image\/(?:png|jpeg|jpg|webp);base64,([A-Za-z0-9+/]+={0,2})$/;

function decodeDataImage(url: string): Buffer | null {
  if (!url.startsWith("data:")) return null;
  const match = DATA_IMAGE_URL.exec(url);
  if (!match) throw new StorageError("fetch", "Image data URL is not a supported base64 image.");
  const buffer = Buffer.from(match[1], "base64");
  if (buffer.byteLength === 0) throw new StorageError("fetch", "Image data URL is empty.");
  if (buffer.byteLength > MAX_SOURCE_BYTES) throw new StorageError("fetch", "Image too large.");
  return buffer;
}

/** The picture behind an address `generateImage` gave. */
export async function download(url: string): Promise<Buffer> {
  const inline = decodeDataImage(url);
  if (inline) return inline;
  if (!isAllowedSourceUrl(url)) throw new StorageError("fetch", `Image host not allowed: ${url}`);

  let response: Response;
  try {
    response = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch (error) {
    throw new StorageError("fetch", error instanceof Error ? error.message : "download failed");
  }
  if (!response.ok) throw new StorageError("fetch", `Image download failed: ${response.status}`);

  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_SOURCE_BYTES) {
    await response.body?.cancel().catch(() => undefined);
    throw new StorageError("fetch", "Image too large.");
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.byteLength > MAX_SOURCE_BYTES) throw new StorageError("fetch", "Image too large.");
  return buffer;
}

/**
 * One signed request to R2, repeated when it hangs, drops or answers 429 or 5xx.
 *
 * aws4fetch only signs. Its own `fetch` hands the signal over inside a Request,
 * where Node lets it be garbage-collected: the timeout then never fires, and an
 * upload that hangs holds its photograph, and every retry of it, for good.
 */
async function send(key: string, init: { method: string; headers?: Record<string, string>; body?: Uint8Array<ArrayBuffer> }): Promise<void> {
  const { config, aws } = getClient();
  const giveUpAt = Date.now() + R2_PATIENCE_MS;
  for (let attempt = 1; ; attempt += 1) {
    let problem: string;
    try {
      const signed = await aws.sign(objectUrl(config, key), init);
      const response = await fetch(signed.url, {
        method: init.method,
        headers: signed.headers,
        body: init.body,
        cache: "no-store",
        signal: AbortSignal.timeout(R2_TIMEOUT_MS),
      });
      await response.body?.cancel().catch(() => undefined);
      if (response.ok) return;
      problem = String(response.status);
      if (response.status !== 429 && response.status < 500) throw new StorageError("upload", `R2 upload failed: ${problem}`);
    } catch (error) {
      if (error instanceof StorageError) throw error;
      problem = error instanceof Error ? error.message : "unknown";
    }
    if (attempt >= R2_ATTEMPTS || Date.now() > giveUpAt) throw new StorageError("upload", `R2 upload failed: ${problem}`);
    await new Promise((resolve) => setTimeout(resolve, Math.random() * Math.min(50 * 2 ** attempt, 5_000)));
  }
}

async function put(key: string, body: Buffer): Promise<string> {
  await send(key, {
    method: "PUT",
    body: new Uint8Array(body),
    // Explicit: R2 answers 411 when the body arrives chunked, which happened
    // intermittently through Next's patched fetch.
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(body.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
  return `${getClient().config.publicBaseUrl}/${key}`;
}

/** Throws when R2 is not configured. Call before paying for an image that could not be stored. */
export function assertStorageConfigured(): void {
  getClient();
}

/** Uploads the cut-out that belongs beside a stored photograph. See lib/cutout.ts. */
export async function storeCutout(photographUrl: string, cutout: Buffer): Promise<string> {
  const { config } = getClient();
  const prefix = `${config.publicBaseUrl}/`;
  if (!photographUrl.startsWith(prefix)) throw new StorageError("upload", "Not a photograph in our bucket.");
  return put(cutoutUrl(photographUrl.slice(prefix.length)), cutout);
}

/** A photograph ready to be stored: both sizes and the cut-out, as WebP. */
export interface PreparedImage {
  full: Buffer;
  thumb: Buffer;
  cutout: Buffer;
}

/** Transcodes a picture. The heavy half of storing one, in memory and in CPU. */
export async function prepareImage(downloaded: Buffer): Promise<PreparedImage> {
  try {
    const { data, width, height } = await whitenBackgroundRaw(downloaded);
    const raw = { raw: { width, height, channels: 3 as const } };
    const resize = (to: number, quality: number, effort: number) =>
      sharp(data, raw).resize({ width: to, withoutEnlargement: true }).webp({ quality, effort }).toBuffer();
    // The large one costs half as much at effort 2, and one point of quality makes up for it.
    const [full, thumb, cutout] = await Promise.all([resize(1024, 81, 2), resize(400, 65, 4), cutForField(data, raw)]);
    return { full, thumb, cutout };
  } catch (error) {
    throw new StorageError("process", error instanceof Error ? error.message : "transcode failed");
  }
}

/** Uploads a prepared photograph. Rejects rather than returning a URL that does not work. */
export async function uploadImage(drinkId: string, { full, thumb, cutout }: PreparedImage) {
  const digest = createHash("sha256").update(full).digest("hex").slice(0, 16);
  const key = `drinks/${drinkId}/${digest}-full.webp`;
  const [imageUrl, thumbnailUrl] = await Promise.all([
    put(key, full),
    put(`drinks/${drinkId}/${digest}-thumb.webp`, thumb),
    put(cutoutUrl(key), cutout),
  ]);
  return { imageUrl, thumbnailUrl };
}

/** Deletes the photographs and the cut-outs beside them. Best effort: a leftover object costs a little storage, a thrown error would fail a finished request. */
export async function deleteImages(urls: (string | null)[]): Promise<void> {
  let current: ReturnType<typeof getClient>;
  try {
    current = getClient();
  } catch {
    return;
  }
  const prefix = `${current.config.publicBaseUrl}/`;

  const ours = urls.filter((url): url is string => Boolean(url?.startsWith(prefix)));

  await Promise.all(
    [...new Set([...ours, ...ours.map(cutoutUrl)])]
      .map((url) => send(url.slice(prefix.length), { method: "DELETE" }).catch(() => undefined)),
  );
}
