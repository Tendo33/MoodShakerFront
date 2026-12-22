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

async function download(url: string): Promise<Buffer> {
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

async function put(key: string, body: Buffer): Promise<string> {
  const { config, aws } = getClient();
  const response = await aws.fetch(objectUrl(config, key), {
    method: "PUT",
    body: new Uint8Array(body),
    // Explicit: R2 answers 411 when the body arrives chunked, which happened
    // intermittently through Next's patched fetch.
    headers: {
      "Content-Type": "image/webp",
      "Content-Length": String(body.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
    cache: "no-store",
  });
  if (!response.ok) throw new StorageError("upload", `R2 upload failed: ${response.status}`);
  return `${config.publicBaseUrl}/${key}`;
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

/**
 * Downloads, transcodes and uploads the photograph at both sizes and its
 * cut-out. Rejects rather than returning a temporary URL.
 */
export async function storeImage(drinkId: string, sourceUrl: string) {
  const downloaded = await download(sourceUrl);

  let full: Buffer;
  let thumb: Buffer;
  let cutout: Buffer;
  try {
    const raw = await whitenBackgroundRaw(downloaded);
    const resize = (width: number, quality: number) =>
      sharp(raw.data, { raw: { width: raw.width, height: raw.height, channels: 3 } })
        .resize({ width, withoutEnlargement: true })
        .webp({ quality, alphaQuality: 92 })
        .toBuffer();
    const cut = sharp(raw.data, { raw: { width: raw.width, height: raw.height, channels: 3 } })
      .png({ compressionLevel: 1 })
      .toBuffer()
      .then(cutForField);
    [full, thumb, cutout] = await Promise.all([resize(1024, 80), resize(400, 65), cut]);
  } catch (error) {
    throw new StorageError("process", error instanceof Error ? error.message : "transcode failed");
  }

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
      .map((url) =>
        current.aws
          .fetch(objectUrl(current.config, url.slice(prefix.length)), { method: "DELETE" })
          .catch(() => undefined),
      ),
  );
}
