/**
 * Every drink photograph is stored beside a cut-out of itself: the glass on a
 * transparent ground, cropped to its edges, so it can stand on any mood colour.
 * The cut-out's address follows from the photograph's, so nothing extra is kept
 * in the database and the original stays what it was.
 *
 *   /drinks/gin-tonic-07d1d429.webp            → …/gin-tonic-07d1d429-cut.webp
 *   https://…/drinks/{id}/{digest}-full.webp   → …/drinks/{id}/{digest}-cut.webp
 */
export function cutoutUrl(photographUrl: string): string {
  return photographUrl.replace(/(?:-full|-thumb)?\.webp$/, "-cut.webp");
}
