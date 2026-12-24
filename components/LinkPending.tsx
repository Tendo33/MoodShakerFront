"use client";

import { useLinkStatus } from "next/link";

/** Inside a link to a page that is made on request: dims the link while the page is on its way (`a:has([data-pending])`). */
export function LinkPending() {
  return useLinkStatus().pending ? <span data-pending hidden /> : null;
}
