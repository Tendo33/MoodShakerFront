"use client";

import { useLinkStatus } from "next/link";

/**
 * Says "pressed, and on its way" for a link whose page has not arrived yet: a
 * hairline along the foot of the link that appears only if the wait is long
 * enough to notice (see `.link-hint` in app/globals.css). It is always
 * rendered and absolutely placed, so showing it moves nothing. Must sit inside
 * a `Link`, and the link must be `relative`.
 */
export function LinkHint() {
  const { pending } = useLinkStatus();
  return <span aria-hidden className="link-hint" data-pending={pending ? "" : undefined} />;
}
