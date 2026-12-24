import "server-only";

import { Slots, SlotsFullError, type Slot } from "@/lib/slots";

/**
 * OpenAI-compatible chat and image endpoints.
 *
 * Chat, and the SiliconFlow image API, never retry an HTTP error: a 4xx fails
 * the same way twice, and a 5xx from an LLM usually means the request was
 * expensive. Only a dropped connection gets one more attempt. Timeouts are not
 * retried either, since the upstream may still be generating and a retry would
 * double the cost.
 *
 * IMAGE_PROVIDER=openai (c2a and other OpenAI Images gateways) is the
 * exception. Those calls often run for most of a minute and occasionally come
 * back 429 or 5xx, so they wait longer and retry those two statuses. A 5xx
 * counts against the attempts, because the picture may have been paid for. A
 * 429 was never started and costs nothing: fewer run at once, and it waits.
 */

// DeepSeek-V3.2 writes about 16 tokens a second; a bilingual recipe is ~1,500.
const CHAT_TIMEOUT_MS = 150_000;
/** SiliconFlow Qwen-Image usually returns well inside a minute. */
const SILICONFLOW_IMAGE_TIMEOUT_MS = 60_000;
/** c2a / gpt-image commonly takes 20–60s to answer. */
const OPENAI_IMAGE_TIMEOUT_MS = 120_000;
/**
 * What a diffusion model adds to a product shot unasked. Each of these shows
 * once the picture is laid on a coloured field (see DESIGN.md, Pictures).
 */
const SILICONFLOW_NEGATIVE_PROMPT =
  "grey background, gray background, gradient background, vignette, table, surface, floor, horizon line, " +
  "cast shadow, drop shadow, reflection, low quality, blurry, distorted, text, watermark";
/** One try plus two retries. A timeout still does not consume a retry. */
const OPENAI_IMAGE_ATTEMPTS = 3;
/** Same ceiling as lib/storage.ts. A larger payload is rejected before it is stored. */
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_RETRY_DELAY_MS = 10_000;
/** How long one picture goes on being refused with 429 before it gives up. */
const RATE_LIMIT_PATIENCE_MS = 5 * 60_000;
/** Pictures asked for at once, as long as the provider keeps up. */
const MAX_IMAGE_REQUESTS = 200;

const g = globalThis as unknown as { __moodshakerImageRequests?: Slots };
const imageRequests = (g.__moodshakerImageRequests ??= new Slots(MAX_IMAGE_REQUESTS));

export class ProviderError extends Error {
  constructor(message: string, readonly status: number | null = null) {
    super(message);
    this.name = "ProviderError";
  }
}

/** No answer came at all, so it may be worth asking once more. */
class ConnectionError extends ProviderError {}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatRequest {
  messages: ChatMessage[];
  jsonSchema?: { name: string; schema: Record<string, unknown> };
  signal?: AbortSignal;
  /**
   * Called with each piece of text as the model writes it. Asks the endpoint to
   * stream; the resolved value is the whole text either way.
   */
  onDelta?: (text: string) => void;
}

/** The seam the generator depends on, so tests can drive it without a network. */
export type ChatFn = (request: ChatRequest) => Promise<string>;

function env(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new ProviderError(`${name} is not configured.`);
  return value;
}

function retryDelayMs(response: Response, attempt: number): number {
  const header = response.headers.get("retry-after")?.trim();
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, MAX_RETRY_DELAY_MS);
    const when = Date.parse(header);
    if (!Number.isNaN(when)) return Math.min(Math.max(when - Date.now(), 0), MAX_RETRY_DELAY_MS);
  }
  return Math.min(1_000 * 2 ** attempt, 8_000);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isCallerAborted(error: unknown, callerSignal?: AbortSignal): boolean {
  return Boolean(callerSignal?.aborted || (error instanceof Error && error.name === "AbortError"));
}

/** A time limit that can be paused, for an answer whose body is read later than its headers. */
interface Clock {
  signal: AbortSignal;
  start: () => void;
  stop: () => void;
}

function clock(ms: number): Clock {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const start = () => {
    clearTimeout(timer);
    timer = setTimeout(() => controller.abort(new DOMException(`Timed out after ${ms}ms`, "TimeoutError")), ms);
    timer.unref();
  };
  start();
  return { signal: controller.signal, start, stop: () => clearTimeout(timer) };
}

/** One POST. Only a dropped connection is sent again, up to `attempts`. The clock is still running when it answers. */
async function postJson(
  url: string,
  apiKey: string,
  body: unknown,
  timeoutMs: number,
  { attempts = 2, callerSignal }: { attempts?: number; callerSignal?: AbortSignal } = {},
): Promise<{ response: Response; limit: Clock }> {
  for (let attempt = 1; ; attempt += 1) {
    if (callerSignal?.aborted) {
      throw callerSignal.reason instanceof Error
        ? callerSignal.reason
        : new DOMException("Request aborted", "AbortError");
    }
    const limit = clock(timeoutMs);
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify(body),
        signal: callerSignal ? AbortSignal.any([limit.signal, callerSignal]) : limit.signal,
      });
      return { response, limit };
    } catch (error) {
      limit.stop();
      if (isCallerAborted(error, callerSignal)) throw error;
      if (error instanceof Error && error.name === "TimeoutError") {
        throw new ProviderError(`Request timed out after ${timeoutMs}ms.`);
      }
      if (attempt >= attempts) throw new ConnectionError(`Connection failed: ${error instanceof Error ? error.message : "unknown"}`);
      await delay(200);
    }
  }
}

async function readJson(response: Response, what: string): Promise<unknown> {
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 400);
    throw new ProviderError(`${what} failed (${response.status}): ${detail}`, response.status);
  }
  try {
    return await response.json();
  } catch {
    throw new ProviderError(`${what} returned a non-JSON body.`, response.status);
  }
}

/**
 * Collects a streamed completion. A stream that stops without a finish reason or
 * `[DONE]` was cut off, and is a provider failure rather than a recipe to repair.
 */
async function readChatStream(response: Response, onDelta: (text: string) => void): Promise<string> {
  if (!response.body) throw new ProviderError("Chat completion returned no stream.");
  const decoder = new TextDecoder();
  const reader = response.body.getReader();
  let pending = "";
  let content = "";
  let finished = false;

  const readLine = (raw: string) => {
    const line = raw.trim();
    if (!line.startsWith("data:")) return;
    const data = line.slice(5).trim();
    if (data === "[DONE]") {
      finished = true;
      return;
    }
    let frame: {
      error?: { message?: string } | string;
      choices?: { delta?: { content?: string | null }; finish_reason?: string | null }[];
    };
    try {
      frame = JSON.parse(data);
    } catch {
      throw new ProviderError("Chat completion streamed a malformed frame.");
    }
    if (frame.error) {
      const detail = typeof frame.error === "string" ? frame.error : frame.error.message;
      throw new ProviderError(`Chat completion failed mid-stream: ${(detail ?? "unknown").slice(0, 400)}`);
    }
    const choice = frame.choices?.[0];
    if (choice?.delta?.content) {
      content += choice.delta.content;
      onDelta(choice.delta.content);
    }
    if (choice?.finish_reason) finished = true;
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      pending += decoder.decode(value, { stream: !done });
      const lines = pending.split("\n");
      pending = done ? "" : (lines.pop() ?? "");
      lines.forEach(readLine);
      if (done) break;
    }
  } catch (error) {
    void reader.cancel().catch(() => undefined);
    if (error instanceof ProviderError) throw error;
    if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")) throw error;
    throw new ProviderError(`Chat stream broke off: ${error instanceof Error ? error.message : "unknown"}`);
  }
  if (!finished) throw new ProviderError("Chat stream ended early.");
  return content;
}

/**
 * Chat completion. Endpoints that enforce `json_schema` are opted in with
 * OPENAI_SUPPORTS_JSON_SCHEMA=true; everything else gets `json_object`, and the
 * caller validates either way. OPENAI_DISABLE_THINKING=true sends
 * `enable_thinking: false` for hybrid models (Qwen3 on SiliconFlow) that would
 * otherwise reason for a minute before answering; other endpoints may reject it.
 */
export const chat: ChatFn = async ({ messages, jsonSchema, signal, onDelta }) => {
  const baseUrl = env("OPENAI_BASE_URL").replace(/\/+$/, "");
  const strict = process.env.OPENAI_SUPPORTS_JSON_SCHEMA === "true";

  const { response } = await postJson(
    `${baseUrl}/chat/completions`,
    env("OPENAI_API_KEY"),
    {
      model: env("OPENAI_MODEL"),
      messages,
      temperature: 0.8,
      max_tokens: 4000,
      ...(onDelta && { stream: true }),
      ...(process.env.OPENAI_DISABLE_THINKING === "true" && { enable_thinking: false }),
      ...(jsonSchema && {
        response_format: strict
          ? { type: "json_schema", json_schema: { ...jsonSchema, strict: true } }
          : { type: "json_object" },
      }),
    },
    CHAT_TIMEOUT_MS,
    { callerSignal: signal },
  );

  let content: string | undefined;
  if (onDelta && response.ok && response.headers.get("content-type")?.includes("text/event-stream")) {
    content = await readChatStream(response, onDelta);
  } else {
    // Some gateways ignore `stream` and answer in one piece.
    const data = (await readJson(response, "Chat completion")) as {
      choices?: { message?: { content?: string } }[];
    };
    content = data.choices?.[0]?.message?.content;
    if (content) onDelta?.(content);
  }
  if (!content?.trim()) throw new ProviderError("Chat completion returned no content.");
  return content;
};

type ImageProviderName = "siliconflow" | "openai";

function imageProvider(): ImageProviderName {
  const name = process.env.IMAGE_PROVIDER?.trim().toLowerCase() || "siliconflow";
  if (name === "siliconflow" || name === "openai") return name;
  throw new ProviderError("IMAGE_PROVIDER must be siliconflow or openai.");
}

function imageModel(provider: ImageProviderName): string {
  const configured = process.env.IMAGE_MODEL?.trim();
  if (configured) return configured;
  return provider === "openai" ? "gpt-image-2.6" : "Qwen/Qwen-Image";
}

/** OpenAI Images `b64_json`, as a data URL `prepareImage` already knows how to persist. */
function imageDataUrl(b64: string): string {
  const cleaned = b64.replace(/\s+/g, "");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned) || cleaned.length % 4 === 1) {
    throw new ProviderError("Image generation returned invalid base64.");
  }
  const padded = cleaned.length % 4 === 0 ? cleaned : `${cleaned}${"=".repeat(4 - (cleaned.length % 4))}`;
  const padding = padded.endsWith("==") ? 2 : padded.endsWith("=") ? 1 : 0;
  const bytes = (padded.length / 4) * 3 - padding;
  if (bytes <= 0 || bytes > MAX_IMAGE_BYTES) {
    throw new ProviderError("Image generation returned an unusable image.");
  }
  return `data:image/png;base64,${padded}`;
}

/** Asks for one picture and answers once the provider has it, retrying what is worth retrying. The caller releases the slot. */
async function requestImage(provider: ImageProviderName, prompt: string): Promise<{ response: Response; limit: Clock; slot: Slot }> {
  const openai = provider === "openai";
  const body = openai
    ? {
        model: imageModel(provider),
        prompt,
        size: "1024x1024",
        quality: "high",
        n: 1,
      }
    : {
        model: imageModel(provider),
        prompt,
        negative_prompt: SILICONFLOW_NEGATIVE_PROMPT,
        image_size: "1024x1024",
        batch_size: 1,
        num_inference_steps: 20,
        guidance_scale: 7.5,
      };
  const url = env("IMAGE_API_URL");
  const key = env("IMAGE_API_KEY");

  let failures = 0;
  let refusals = 0;
  let refusedSince = 0;
  for (;;) {
    const slot = await imageRequests.take({ first: refusals + failures > 0 });
    let wait: number;
    let done = false;
    try {
      const { response, limit } = await postJson(
        url,
        key,
        body,
        openai ? OPENAI_IMAGE_TIMEOUT_MS : SILICONFLOW_IMAGE_TIMEOUT_MS,
        // Counted here together with the 5xx, so the two never multiply.
        { attempts: openai ? 1 : 2 },
      );
      if (response.ok) {
        slot.faster();
        // It may stand in line before it is read, and must not run out of time there: it is paid for.
        limit.stop();
        done = true;
        return { response, limit, slot };
      }
      if (response.status === 429) slot.slower();
      // Reads the answer, which also frees the connection.
      const failure = await readJson(response, "Image generation").then(
        () => new ProviderError("Image generation failed."),
        (error: unknown) => error as Error,
      );
      if (!openai) throw failure;
      if (response.status === 429) {
        refusedSince ||= Date.now();
        // An empty account is refused with 429 too, and waiting does not fill it.
        if (failure.message.includes("insufficient_quota") || Date.now() - refusedSince > RATE_LIMIT_PATIENCE_MS) throw failure;
        // Spread out, so those refused together do not come back together.
        wait = Math.max(retryDelayMs(response, refusals), 250) * (1 + Math.random() / 2);
        refusals += 1;
      } else if (response.status >= 500) {
        failures += 1;
        if (failures >= OPENAI_IMAGE_ATTEMPTS) throw failure;
        wait = retryDelayMs(response, failures - 1);
      } else {
        throw failure;
      }
    } catch (error) {
      if (!openai || !(error instanceof ConnectionError) || ++failures >= OPENAI_IMAGE_ATTEMPTS) throw error;
      wait = 200;
    } finally {
      // The one path that keeps the slot is the finished picture.
      if (!done) slot.release();
    }
    await delay(wait);
  }
}

/** The address in a finished answer: the provider's own, or a data URL made from `b64_json`. */
async function readImage(provider: ImageProviderName, response: Response): Promise<string> {
  const data = (await readJson(response, "Image generation")) as {
    images?: { url?: string }[];
    data?: { url?: string; b64_json?: string }[];
  };
  if (provider === "openai") {
    const image = data.data?.[0];
    if (typeof image?.b64_json === "string" && image.b64_json.trim()) return imageDataUrl(image.b64_json);
    if (typeof image?.url === "string" && image.url.trim()) return image.url.trim();
    throw new ProviderError("Image generation returned no image.");
  }
  const url = data.images?.[0]?.url ?? data.data?.[0]?.url;
  if (!url) throw new ProviderError("Image generation returned no image URL.");
  return url;
}

/**
 * Generates a picture and answers with a URL the caller stores itself.
 *
 * SiliconFlow, and an OpenAI response that already has `url`, return the
 * provider's temporary HTTPS address. `b64_json` comes back as a `data:` URL
 * so `prepareImage` can run the same WebP → R2 path it uses for that address.
 * Node's fetch reads the data URL too (`pnpm seeds:build`).
 *
 * `receive` decides when the picture itself, about a megabyte, is read into
 * memory: until it calls `read`, a finished picture waits on the connection.
 */
export function generateImage(prompt: string): Promise<string>;
export function generateImage<T>(prompt: string, receive: (read: () => Promise<string>) => Promise<T>): Promise<T>;
export async function generateImage<T>(
  prompt: string,
  receive: (read: () => Promise<string>) => Promise<T | string> = (read) => read(),
): Promise<T | string> {
  const provider = imageProvider();
  let answer: Awaited<ReturnType<typeof requestImage>>;
  try {
    answer = await requestImage(provider, prompt);
  } catch (error) {
    if (error instanceof SlotsFullError) throw new ProviderError("Too many pictures are waiting already.", 503);
    throw error;
  }
  const { response, limit, slot } = answer;
  const read = () => {
    limit.start();
    return readImage(provider, response).finally(() => {
      limit.stop();
      slot.release();
    });
  };
  try {
    return await receive(read);
  } finally {
    slot.release();
  }
}
