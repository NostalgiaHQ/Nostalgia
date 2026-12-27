// The home page's dock: the picture behind the page follows the mode under the pointer or with focus, and goes back to
// the page's own after. A picture loads the first time it is asked for, so nobody downloads eight of them.
const WAIT = 140;

const dock = document.querySelector<HTMLElement>("[data-dock]");
const art = document.querySelector<HTMLElement>("[data-art]");
if (dock && art) {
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

  dock.addEventListener("pointerover", (event) => {
    if (event.pointerType === "mouse") want(pictureOf(event.target));
  });
  dock.addEventListener("pointerleave", () => want(undefined));
  dock.addEventListener("focusin", (event) => want(pictureOf(event.target)));
  dock.addEventListener("focusout", () => want(undefined));
}
