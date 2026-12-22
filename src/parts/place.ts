/** Puts an open sheet next to the button it belongs to: below it if there is room, otherwise above, and never outside of the window. */
export function placeBy(button: HTMLElement | null, sheet: HTMLElement | null): void {
  if (!button || !sheet) return;
  const box = button.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = sheet;
  const below = box.bottom + 8 + height <= window.innerHeight - 8;
  sheet.style.top = `${Math.max(8, below ? box.bottom + 8 : Math.min(box.top - 8 - height, window.innerHeight - height - 8))}px`;
  sheet.style.left = `${Math.max(8, Math.min(box.right - width, window.innerWidth - width - 8))}px`;
}
