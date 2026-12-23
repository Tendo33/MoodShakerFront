/** A button that goes away with what it did leaves the focus nowhere: hand it to what took its place. */
export function keepFocusIn(place: Element | null): void {
  requestAnimationFrame(() => {
    if (document.activeElement !== document.body || !(place instanceof HTMLElement)) return;
    (place.querySelector<HTMLElement>("button, a, input") ?? place).focus({ preventScroll: true });
  });
}
