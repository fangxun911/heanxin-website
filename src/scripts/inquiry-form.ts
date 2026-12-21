// Static-site inquiry form: validates files locally, then hands the inquiry to the visitor's email client.
// No server exists, so attachments cannot be sent automatically — the UI says so explicitly.

type Lang = "en" | "zh";
type Messages = Record<string, Record<Lang, string>>;

const BYTES_PER_MB = 1024 * 1024;
const MAX_MAILTO_LENGTH = 1800;

const currentLang = (): Lang =>
  document.documentElement.getAttribute("data-lang") === "en" ? "en" : "zh";

function formatSize(bytes: number): string {
  return bytes >= BYTES_PER_MB
    ? `${(bytes / BYTES_PER_MB).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function extensionOf(fileName: string): string {
  return fileName.includes(".") ? (fileName.split(".").pop() ?? "").toLowerCase() : "";
}

function fieldLabel(form: HTMLFormElement, selector: string, fallback: string): string {
  return (
    form.querySelector(`${selector} [lang="${currentLang()}"]`)?.textContent?.trim() || fallback
  );
}

function initForm(form: HTMLFormElement) {
  if (form.dataset.bound) return;
  form.dataset.bound = "true";

  const messages: Messages = JSON.parse(form.dataset.messages ?? "{}");
  const allowed = (form.dataset.extensions ?? "").split(",").filter(Boolean);
  const maxMb = Number(form.dataset.maxMb ?? 20);
  const recipient = form.dataset.recipient ?? "";
  const subject = form.dataset.subject ?? "Inquiry";

  const input = form.querySelector<HTMLInputElement>("[data-file-input]");
  const dropzone = form.querySelector<HTMLElement>("[data-dropzone]");
  const list = form.querySelector<HTMLElement>("[data-file-list]");
  const errorBox = form.querySelector<HTMLElement>("[data-file-error]");
  const status = form.querySelector<HTMLElement>("[data-form-status]");
  if (!input || !dropzone || !list || !errorBox || !status) return;

  let files: File[] = [];
  let lastBody = "";
  let lastHref = "";

  const text = (key: string, vars: Record<string, string> = {}): string => {
    const template = messages[key]?.[currentLang()] ?? key;
    return template.replace(/\{(\w+)\}/g, (_, name: string) => vars[name] ?? "");
  };

  const renderFiles = () => {
    list.replaceChildren(
      ...files.map((file, index) => {
        const item = document.createElement("li");
        item.className =
          "border-line flex items-center justify-between gap-3 rounded-lg border bg-white px-4 py-2.5 text-sm";

        const label = document.createElement("span");
        label.className = "min-w-0 truncate font-medium text-ink";
        label.textContent = `${file.name} · ${formatSize(file.size)}`;

        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "text-ember-700 shrink-0 font-semibold hover:underline";
        remove.textContent = text("remove");
        remove.addEventListener("click", () => {
          files = files.filter((_, position) => position !== index);
          status.hidden = true;
          renderFiles();
        });

        item.append(label, remove);
        return item;
      })
    );
  };

  const showFileError = (message: string) => {
    errorBox.textContent = message;
    errorBox.classList.toggle("hidden", message === "");
  };

  const addFiles = (incoming: File[]) => {
    const unsupported: string[] = [];
    const oversized: string[] = [];

    for (const file of incoming) {
      if (!allowed.includes(extensionOf(file.name))) unsupported.push(file.name);
      else if (file.size > maxMb * BYTES_PER_MB) oversized.push(file.name);
      else if (!files.some((known) => known.name === file.name && known.size === file.size)) {
        files = [...files, file];
      }
    }

    const problems: string[] = [];
    if (unsupported.length)
      problems.push(text("unsupportedType", { names: unsupported.join(", ") }));
    if (oversized.length)
      problems.push(text("tooLarge", { mb: String(maxMb), names: oversized.join(", ") }));
    showFileError(problems.join(" "));
    status.hidden = true;
    renderFiles();
  };

  input.addEventListener("change", () => {
    addFiles(Array.from(input.files ?? []));
    input.value = "";
  });

  for (const type of ["dragenter", "dragover"]) {
    dropzone.addEventListener(type, (event) => {
      event.preventDefault();
      dropzone.classList.add("is-dragging");
    });
  }
  for (const type of ["dragleave", "drop"]) {
    dropzone.addEventListener(type, () => dropzone.classList.remove("is-dragging"));
  }
  dropzone.addEventListener("drop", (event) => {
    event.preventDefault();
    addFiles(Array.from((event as DragEvent).dataTransfer?.files ?? []));
  });

  const buildBody = (): string => {
    const data = new FormData(form);
    const lines: string[] = [];

    form
      .querySelectorAll<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >("input:not([type=checkbox]):not([type=file]), select, textarea")
      .forEach((control) => {
        const value = String(data.get(control.name) ?? "").trim();
        if (!value) return;
        lines.push(`${fieldLabel(form, `label[for="${control.id}"]`, control.name)}: ${value}`);
      });

    form.querySelectorAll<HTMLFieldSetElement>("fieldset").forEach((group) => {
      const names = new Set(
        Array.from(group.querySelectorAll<HTMLInputElement>("input[type=checkbox]")).map(
          (box) => box.name
        )
      );
      names.forEach((name) => {
        const values = data.getAll(name).map(String);
        if (values.length === 0) return;
        const legend =
          group.querySelector(`legend [lang="${currentLang()}"]`)?.textContent?.trim() ?? name;
        lines.push(`${legend}: ${values.join(", ")}`);
      });
    });

    const attachments = files.map((file) => `${file.name} (${formatSize(file.size)})`);
    lines.push(`${text("selectedFiles")}: ${attachments.join("; ") || text("noFiles")}`);
    return lines.join("\n");
  };

  const buildHref = (body: string) =>
    `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  const renderStatus = () => {
    if (status.hidden) return;
    const title = status.querySelector("[data-status-title]");
    const body = status.querySelector("[data-status-body]");
    const copyLabel = status.querySelector("[data-copy-label]");
    const mailLabel = status.querySelector("[data-mailto-label]");
    const link = status.querySelector<HTMLAnchorElement>("[data-mailto-link]");
    const full = status.querySelector<HTMLTextAreaElement>("[data-full-inquiry]");
    const longMessage = status.querySelector<HTMLElement>("[data-long-message]");
    if (full) full.value = lastBody;
    if (longMessage) longMessage.hidden = buildHref(lastBody).length <= MAX_MAILTO_LENGTH;
    if (title) title.textContent = text("readyTitle");
    if (body) {
      body.textContent =
        files.length > 0
          ? text("readyBodyWithFiles", { email: recipient, count: String(files.length) })
          : text("readyBody", { email: recipient });
    }
    if (copyLabel) copyLabel.textContent = text("copy");
    if (mailLabel) mailLabel.textContent = text("openMail");
    if (link) link.href = lastHref;
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    lastBody = buildBody();
    const body = buildHref(lastBody).length <= MAX_MAILTO_LENGTH ? lastBody : text("truncated");
    lastHref = buildHref(body);

    status.hidden = false;
    renderStatus();
    status.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
      block: "nearest",
    });
  });

  status.querySelector("[data-copy]")?.addEventListener("click", async (event) => {
    const label = (event.currentTarget as HTMLElement).querySelector("[data-copy-label]");
    try {
      await navigator.clipboard.writeText(lastBody);
      if (label) label.textContent = text("copied");
    } catch {
      if (label) label.textContent = text("copyFailed");
    }
  });

  const prefillParam = new URLSearchParams(window.location.search).get("category");
  if (prefillParam) {
    const select = form.querySelector<HTMLSelectElement>('select[name="category"]');
    const option = Array.from(select?.options ?? []).find(
      (item) => item.dataset.slug === prefillParam
    );
    if (select && option) select.value = option.value;
  }

  form.addEventListener("input", () => {
    status.hidden = true;
  });
  const languageObserver = new MutationObserver(() => {
    renderFiles();
    renderStatus();
  });
  languageObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-lang"],
  });
  document.addEventListener("astro:before-swap", () => languageObserver.disconnect(), {
    once: true,
  });
}

export function initInquiryForms() {
  document.querySelectorAll<HTMLFormElement>("[data-inquiry-form]").forEach(initForm);
}
