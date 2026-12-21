// Progressive enhancement for motion: header state, reading progress, counters and pointer glow.
// Everything degrades to static content when JavaScript or motion is unavailable.

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const COUNT_DURATION_MS = 1600;
const HEADER_STICKY_OFFSET_PX = 24;

let scrollFrame = 0;

function updateScrollState() {
  scrollFrame = 0;
  const root = document.documentElement;
  const scrollable = root.scrollHeight - window.innerHeight;
  const progress = scrollable > 0 ? Math.min(window.scrollY / scrollable, 1) : 0;
  root.style.setProperty("--scroll", progress.toFixed(4));

  const header = document.querySelector<HTMLElement>("[data-site-header]");
  header?.toggleAttribute("data-scrolled", window.scrollY > HEADER_STICKY_OFFSET_PX);
}

function requestScrollState() {
  if (!scrollFrame) scrollFrame = window.requestAnimationFrame(updateScrollState);
}

function formatCount(value: number, decimals: number) {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function animateCount(element: HTMLElement) {
  const target = Number(element.dataset.count);
  if (!Number.isFinite(target)) return;

  const decimals = Number(element.dataset.countDecimals ?? 0);
  const finalText = element.textContent ?? formatCount(target, decimals);
  const startedAt = performance.now();

  const tick = (now: number) => {
    const progress = prefersReducedMotion()
      ? 1
      : Math.min((now - startedAt) / COUNT_DURATION_MS, 1);
    const eased = 1 - Math.pow(1 - progress, 4);
    element.textContent = progress < 1 ? formatCount(target * eased, decimals) : finalText;
    if (progress < 1) window.requestAnimationFrame(tick);
  };

  element.textContent = formatCount(0, decimals);
  window.requestAnimationFrame(tick);
}

function initCounters() {
  const counters = document.querySelectorAll<HTMLElement>("[data-count]:not([data-count-bound])");
  if (counters.length === 0 || prefersReducedMotion() || !("IntersectionObserver" in window)) {
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        animateCount(entry.target as HTMLElement);
        observer.unobserve(entry.target);
      }
    },
    { threshold: 0.6 }
  );

  counters.forEach((counter) => {
    counter.setAttribute("data-count-bound", "");
    observer.observe(counter);
  });
}

function bindSpotlight() {
  document.addEventListener(
    "pointermove",
    (event) => {
      const target = (event.target as Element | null)?.closest<HTMLElement>(".spotlight");
      if (!target) return;
      const rect = target.getBoundingClientRect();
      target.style.setProperty("--mx", `${event.clientX - rect.left}px`);
      target.style.setProperty("--my", `${event.clientY - rect.top}px`);
    },
    { passive: true }
  );
}

function currentLang(): "en" | "zh" {
  return document.documentElement.getAttribute("data-lang") === "en" ? "en" : "zh";
}

// Inputs and <option> cannot contain bilingual child nodes, so their text is swapped here.
function syncLocalizedAttributes() {
  const lang = currentLang();
  document.querySelectorAll<HTMLImageElement>("img[data-alt-en]").forEach((element) => {
    element.alt = (lang === "en" ? element.dataset.altEn : element.dataset.altZh) ?? "";
  });
  document.querySelectorAll<HTMLElement>("[data-placeholder-en]").forEach((element) => {
    const value = lang === "en" ? element.dataset.placeholderEn : element.dataset.placeholderZh;
    if (value !== undefined) element.setAttribute("placeholder", value);
  });
  document.querySelectorAll<HTMLOptionElement>("option[data-label-en]").forEach((option) => {
    const value = lang === "en" ? option.dataset.labelEn : option.dataset.labelZh;
    if (value !== undefined) option.textContent = value;
  });
}

function init() {
  updateScrollState();
  initCounters();
  syncLocalizedAttributes();
}

if (!window.__heanxinMotionBound) {
  window.__heanxinMotionBound = true;
  window.addEventListener("scroll", requestScrollState, { passive: true });
  window.addEventListener("resize", requestScrollState, { passive: true });
  bindSpotlight();
  new MutationObserver(syncLocalizedAttributes).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-lang"],
  });
}

document.addEventListener("astro:page-load", init);
init();

declare global {
  interface Window {
    __heanxinMotionBound?: boolean;
  }
}

export {};
