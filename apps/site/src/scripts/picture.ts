// A picture that follows the mode under the pointer or with focus, and goes back to its own after: the home page's dock
// changes the one behind the page, a game's card the one at its top. A picture loads the first time it is asked for, so
// nobody downloads fourteen of them.
const WAIT = 140;

/** `links` holds the elements with a `data-picture`; `art` holds the picture they change. */
export function followPicture(links: HTMLElement, art: HTMLElement): void {
  const over = document.createElement("img");
  over.alt = "";
  over.dataset.over = "";
  art.append(over);
  let timer: number | undefined;
  let wanted: string | undefined;

  const want = (picture: string | undefined) => {
    if (picture === wanted) return;
    wanted = picture;
    window.clearTimeout(timer);
    timer = window.setTimeout(async () => {
      if (!picture) return void delete over.dataset.shown;
      const next = new Image();
      next.src = picture;
      // A picture that doesn't load leaves the page's own.
      await next.decode().catch(() => undefined);
      if (wanted !== picture || !next.naturalWidth) return;
      over.src = picture;
      over.dataset.shown = "";
    }, WAIT);
  };
  const pictureOf = (target: EventTarget | null) =>
    (target as Element | null)?.closest<HTMLElement>("[data-picture]")?.dataset.picture;

  links.addEventListener("pointerover", (event) => {
    if (event.pointerType === "mouse") want(pictureOf(event.target));
  });
  links.addEventListener("pointerleave", () => want(undefined));
  links.addEventListener("focusin", (event) => want(pictureOf(event.target)));
  links.addEventListener("focusout", () => want(undefined));
}
