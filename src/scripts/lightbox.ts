// Product gallery lightbox: one shared <dialog>, groups are defined by [data-group] on the thumbnail buttons.

const currentLang = (): "en" | "zh" =>
  document.documentElement.getAttribute("data-lang") === "en" ? "en" : "zh";

function initLightbox() {
  const dialog = document.querySelector<HTMLDialogElement>("[data-lightbox]");
  if (!dialog || dialog.dataset.bound) return;
  dialog.dataset.bound = "true";

  const image = dialog.querySelector<HTMLImageElement>("[data-lightbox-image]");
  const caption = dialog.querySelector<HTMLElement>("[data-lightbox-caption]");
  const counter = dialog.querySelector<HTMLElement>("[data-lightbox-counter]");
  if (!image || !caption || !counter) return;

  let group: HTMLElement[] = [];
  let index = 0;

  const show = (next: number) => {
    index = (next + group.length) % group.length;
    const source = group[index];
    image.src = source.dataset.full ?? "";
    image.alt =
      currentLang() === "en" ? (source.dataset.altEn ?? "") : (source.dataset.altZh ?? "");
    caption.textContent = image.alt;
    counter.textContent = `${index + 1} / ${group.length}`;
  };

  document.querySelectorAll<HTMLElement>("[data-lightbox-open]").forEach((trigger) =>
    trigger.addEventListener("click", () => {
      group = Array.from(
        document.querySelectorAll<HTMLElement>(
          `[data-lightbox-open][data-group="${trigger.dataset.group}"]`
        )
      );
      show(group.indexOf(trigger));
      dialog.showModal();
    })
  );

  dialog.querySelector("[data-lightbox-prev]")?.addEventListener("click", () => show(index - 1));
  dialog.querySelector("[data-lightbox-next]")?.addEventListener("click", () => show(index + 1));
  dialog.querySelector("[data-lightbox-close]")?.addEventListener("click", () => dialog.close());

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") show(index - 1);
    if (event.key === "ArrowRight") show(index + 1);
  });
  dialog.addEventListener("close", () => {
    image.removeAttribute("src");
  });
}

document.addEventListener("astro:page-load", initLightbox);
initLightbox();

export {};
