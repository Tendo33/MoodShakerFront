import "server-only";

import { getOwnedDrink } from "@/lib/db/drinks";
import type { DrinkRow } from "@/lib/db/schema";
import { accessSchema, type Access } from "@/lib/domain/order";
import { createRequestId, fail, isSameOrigin, readJson } from "@/lib/http";

/** Every id there is or was. Postgres refuses to even look up some others. */
const DRINK_ID = /^[a-z0-9-]{1,64}$/;

/**
 * Shared front half of every route that acts on a private drink: same-origin
 * check, edit token from the body, ownership. An unknown id and a wrong token
 * both return 404 so the route cannot be used to probe for ids.
 */
export async function authorizeDrink(
  request: Request,
  params: Promise<{ id: string }>,
  options: {
    /**
     * Called when no drink matches, before answering 404. A route that also
     * serves pours (still being made, or failed) answers for them here.
     */
    onMissing?: (id: string, editToken: string, requestId: string) => Promise<Response | null>;
  } = {},
): Promise<{ ok: true; row: DrinkRow; access: Access; requestId: string } | { ok: false; response: Response }> {
  const requestId = createRequestId();

  if (!isSameOrigin(request)) {
    return { ok: false, response: fail("FORBIDDEN_ORIGIN", 403, requestId) };
  }

  const parsed = accessSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return { ok: false, response: fail("INVALID_PAYLOAD", 400, requestId) };
  }

  const { id } = await params;
  if (!DRINK_ID.test(id)) return { ok: false, response: fail("NOT_FOUND", 404, requestId) };
  const row = await getOwnedDrink(id, parsed.data.editToken);
  if (!row) {
    const answer = await options.onMissing?.(id, parsed.data.editToken, requestId);
    return { ok: false, response: answer ?? fail("NOT_FOUND", 404, requestId) };
  }

  return { ok: true, row, access: parsed.data, requestId };
}
