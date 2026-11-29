import type { AppApi, ExportPreset } from "./app-api";
import { buildPdf } from "./pdf";
import { rasterizeArt, renderSpreadToCanvas } from "./render";
import { escapeHtml } from "./ui";
import { icon } from "./icons";
import { formatPica, formatPt, swatchHex } from "./color";

interface PresetInfo {
  id: ExportPreset;
  label: string;
  description: string;
  extension: string;
  icon: string;
}

const PRESETS: PresetInfo[] = [
  {
    id: "pdf",
    label: "PDF (Print)",
    description: "CMYK process and spot inks, crop marks, bleed and selectable text.",
    extension: "pdf",
    icon: "pdf"
  },
  {
    id: "x4",
    label: "PDF/X-4",
    description: "Print exchange with output intent and transparency preserved.",
    extension: "pdf",
    icon: "pdf"
  },
  {
    id: "a2b",
    label: "PDF/A-2b",
    description: "Archival PDF with flattened transparency and metadata.",
    extension: "pdf",
    icon: "pdf"
  },
  { id: "png", label: "PNG", description: "Current spread as a crisp raster image.", extension: "png", icon: "image" },
  {
    id: "html",
    label: "HTML",
    description: "Semantic article with the type and colours intact.",
    extension: "html",
    icon: "html"
  },
  {
    id: "text",
    label: "Plain text",
    description: "Every story, paragraph by paragraph.",
    extension: "txt",
    icon: "txt"
  },
  {
    id: "package",
    label: "DesignCraft package",
    description: "The native document as JSON — pages, stories, styles and swatches.",
    extension: "designcraft",
    icon: "document"
  }
];

function slug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "document"
  );
}

function presetInfo(preset: ExportPreset): PresetInfo {
  return PRESETS.find(item => item.id === preset) ?? PRESETS[0];
}

function defaultFilename(app: AppApi): string {
  return `${slug(app.doc.name)}.${presetInfo(app.exportState.preset).extension}`;
}

function syncFilename(app: AppApi): void {
  app.exportState.filename = defaultFilename(app);
}

/* ------------------------------------------------------------------ */
/* HTML export                                                         */
/* ------------------------------------------------------------------ */

function buildHtml(app: AppApi): string {
  const doc = app.doc;
  const styles = doc.paragraphStyles
    .map(style => {
      const family = style.font.startsWith("Times")
        ? "Georgia, 'Times New Roman', serif"
        : "Helvetica, Arial, sans-serif";
      const weight = style.font.includes("Bold") ? "700" : "400";
      const italic = style.font.includes("Italic") ? "italic" : "normal";
      return `.s-${style.id} { font-family: ${family}; font-size: ${(style.size / 0.75).toFixed(1)}pt; line-height: ${(
        style.leading / 0.75
      ).toFixed(1)}pt; font-weight: ${weight}; font-style: ${italic}; color: ${swatchHex(
        doc,
        style.fillId,
        "#111"
      )}; text-align: ${style.align === "justify" ? "justify" : style.align}; letter-spacing: ${(
        style.tracking / 1000
      ).toFixed(3)}em; text-indent: ${(style.firstLineIndent / 0.75).toFixed(1)}pt; margin: 0 0 ${Math.max(
        6,
        style.spaceAfter / 0.75
      ).toFixed(1)}pt; }`;
    })
    .join("\n");
  const body = doc.stories
    .filter(story => !story.id.startsWith("story-folio"))
    .map(story => {
      const paragraphs = story.paragraphs
        .map(paragraph => `<p class="s-${paragraph.styleId}">${escapeHtml(paragraph.text)}</p>`)
        .join("\n");
      return `<section data-story="${story.id}">\n${paragraphs}\n</section>`;
    })
    .join("\n");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(doc.title)}</title>
<style>
  :root { background: #fbfaf4; color: #1c1a17; }
  body { margin: 0; padding: 48px 20px 80px; background: #fbfaf4; }
  main { max-width: 640px; margin: 0 auto; }
  h1 { font: 700 40px/1.05 Georgia, "Times New Roman", serif; margin: 0 0 8px; color: #4b0885; }
  .kicker { font: 700 10px/1.4 Helvetica, Arial, sans-serif; letter-spacing: .18em; text-transform: uppercase; color: #a4442f; margin-bottom: 24px; }
  section { margin-bottom: 28px; }
  p { margin: 0 0 12px; }
  ${styles}
  @media print { body { padding: 0; } }
</style>
</head>
<body>
<main>
  <div class="kicker">DesignCraft Quarterly · Spring 2026</div>
  <h1>${escapeHtml(doc.title)}</h1>
${body}
</main>
</body>
</html>
`;
}

function buildPlainText(app: AppApi): string {
  const lines: string[] = [`${app.doc.title}`, "=".repeat(app.doc.title.length), ""];
  for (const story of app.doc.stories) {
    if (story.id.startsWith("story-folio")) continue;
    lines.push(`[${story.name}]`);
    for (const paragraph of story.paragraphs) lines.push(paragraph.text);
    lines.push("");
  }
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* View                                                                */
/* ------------------------------------------------------------------ */

function renderPreview(app: AppApi): void {
  const canvas = document.querySelector<HTMLCanvasElement>("#dc-export-preview");
  if (!canvas) return;
  const artwork = renderSpreadToCanvas(app.doc, app.layout.frames, app.spread(), 1.4, {
    bleed: app.exportState.bleed,
    marks: app.exportState.marks
  });
  canvas.width = artwork.width;
  canvas.height = artwork.height;
  const ctx = canvas.getContext("2d");
  if (ctx) ctx.drawImage(artwork, 0, 0);
}

export function renderExportView(app: AppApi, host: HTMLElement, onBack: () => void): void {
  const state = app.exportState;
  const preset = presetInfo(state.preset);
  host.innerHTML = `<div class="dc-export">
    <header class="dc-export-head">
      <button class="dc-export-back" data-export-back>${icon("chevronLeft", 14)} Back to layout</button>
      <div class="dc-export-title"><h1>Export</h1><span>${escapeHtml(app.doc.name)}</span></div>
      <span class="dc-spacer"></span>
      <span class="dc-export-badge">${icon("check", 12)} Preflight ${
    app.layout.issues.length === 0 ? "clean" : `${app.layout.issues.length} issues`
  }</span>
    </header>
    <div class="dc-export-body">
      <aside class="dc-export-presets">
        <div class="dc-export-label">Format</div>
        ${PRESETS.map(
          item => `<button class="dc-export-preset${
            item.id === state.preset ? " is-active" : ""
          }" data-export-preset="${item.id}">
            <span class="dc-export-preset-icon">${icon(item.icon, 17)}</span>
            <span class="dc-export-preset-meta"><b>${item.label}</b><span>${item.description}</span></span>
          </button>`
        ).join("")}
      </aside>
      <main class="dc-export-main">
        <div class="dc-export-preview"><canvas id="dc-export-preview"></canvas></div>
        <div class="dc-export-progress"><span id="dc-export-progress-bar" style="width:${state.progress}%"></span></div>
        <div class="dc-export-status" id="dc-export-status">${escapeHtml(state.status)}</div>
        <div class="dc-export-meta">
          <span>${preset.label}</span>
          <span>A4 · ${app.spread().length} page${app.spread().length === 1 ? "" : "s"} · ${
    state.preset === "png" ? `${state.dpi} dpi` : "CMYK"
  }</span>
          <span>${app.layout.stats.lines} composed lines · ${app.layout.stats.paragraphs} paragraphs</span>
        </div>
        <button class="dc-export-btn" id="dc-export-btn" data-export-start ${state.exporting ? "disabled" : ""}>${
    state.exporting ? "Exporting…" : `Export ${preset.label}`
  }</button>
      </main>
      <aside class="dc-export-settings">
        <div class="dc-export-label">Settings</div>
        <label class="dc-export-field"><span>File name</span><input class="dc-input" data-export-field="filename" value="${escapeHtml(
          state.filename
        )}" spellcheck="false" /></label>
        <label class="dc-export-field"><span>Pages</span>
          <select class="dc-select" data-export-field="pages">
            <option value="all" ${state.pages === "all" ? "selected" : ""}>All pages (${app.doc.pages.length})</option>
            <option value="spread" ${state.pages === "spread" ? "selected" : ""}>Current spread (${
    app.spread().length
  })</option>
          </select>
        </label>
        <label class="dc-check"><input type="checkbox" data-export-field="bleed" ${
          state.bleed ? "checked" : ""
        } /><span>Include bleed (${formatPica(app.doc.bleed)})</span></label>
        <label class="dc-check"><input type="checkbox" data-export-field="marks" ${
          state.marks ? "checked" : ""
        } /><span>Crop marks</span></label>
        <label class="dc-export-field"><span>Raster resolution</span>
          <select class="dc-select" data-export-field="dpi">
            <option value="150" ${state.dpi === 150 ? "selected" : ""}>150 dpi</option>
            <option value="300" ${state.dpi === 300 ? "selected" : ""}>300 dpi</option>
            <option value="600" ${state.dpi === 600 ? "selected" : ""}>600 dpi</option>
          </select>
        </label>
        <div class="dc-export-summary">
          <div><span>Document</span><b>${app.doc.pages.length} pages</b></div>
          <div><span>Stories</span><b>${app.doc.stories.length}</b></div>
          <div><span>Paragraph styles</span><b>${app.doc.paragraphStyles.length}</b></div>
          <div><span>Swatches</span><b>${app.doc.swatches.length}</b></div>
          <div><span>Bleed</span><b>${formatPica(app.doc.bleed)}</b></div>
          <div><span>Baseline grid</span><b>${formatPt(app.doc.baselineGrid, 1)} pt</b></div>
        </div>
        <p class="dc-export-note">${
          state.preset === "pdf" || state.preset === "x4" || state.preset === "a2b"
            ? "PDF export writes real selectable text with base-14 fonts, CMYK and Separation colour spaces, and crop marks."
            : state.preset === "package"
            ? "The package is plain JSON; open it with File → Open."
            : "Exports the active spread only; change pages in the document first."
        }</p>
      </aside>
    </div>
  </div>`;

  renderPreview(app);

  host.onclick = event => {
    const target = event.target as HTMLElement;
    if (target.closest("[data-export-back]")) {
      onBack();
      return;
    }
    const presetButton = target.closest<HTMLElement>("[data-export-preset]");
    if (presetButton?.dataset.exportPreset) {
      app.exportState.preset = presetButton.dataset.exportPreset as ExportPreset;
      app.exportState.progress = 0;
      app.exportState.status = "Ready to export";
      syncFilename(app);
      renderExportView(app, host, onBack);
      return;
    }
    if (target.closest("[data-export-start]")) {
      void startExport(app, host, onBack);
    }
  };

  host.oninput = event => {
    const input = event.target as HTMLInputElement;
    if (input.dataset.exportField === "filename") app.exportState.filename = input.value;
  };

  host.onchange = event => {
    const input = event.target as HTMLInputElement | HTMLSelectElement;
    const field = input.dataset.exportField;
    if (!field) return;
    if (field === "pages") app.exportState.pages = input.value as "all" | "spread";
    else if (field === "bleed") app.exportState.bleed = (input as HTMLInputElement).checked;
    else if (field === "marks") app.exportState.marks = (input as HTMLInputElement).checked;
    else if (field === "dpi") app.exportState.dpi = Number(input.value);
    renderExportView(app, host, onBack);
  };
}

/* ------------------------------------------------------------------ */
/* Export run                                                          */
/* ------------------------------------------------------------------ */

function download(bytes: Uint8Array | string, filename: string, mime: string): void {
  const blob = new Blob([bytes as BlobPart], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function startExport(app: AppApi, host: HTMLElement, onBack: () => void): Promise<void> {
  if (app.exportState.exporting) return;
  const state = app.exportState;
  state.exporting = true;
  state.progress = 0;
  state.status = "Preparing export…";
  const bar = document.querySelector<HTMLElement>("#dc-export-progress-bar");
  const status = document.querySelector<HTMLElement>("#dc-export-status");
  const button = document.querySelector<HTMLButtonElement>("#dc-export-btn");
  if (button) button.disabled = true;
  const step = (value: number, message: string) => {
    state.progress = value;
    state.status = message;
    if (bar) bar.style.width = `${value}%`;
    if (status) status.textContent = message;
  };
  for (const value of [12, 28, 44, 58, 70]) {
    await new Promise(resolve => window.setTimeout(resolve, 70));
    step(value, `Rendering… ${value}%`);
  }

  const preset = state.preset;
  const filename = state.filename.trim() || defaultFilename(app);
  state.filename = filename;
  try {
    if (preset === "pdf" || preset === "x4" || preset === "a2b") {
      step(76, "Writing PDF pages…");
      const bytes = await buildPdf(
        app.doc,
        app.layout.frames,
        {
          preset: (preset === "pdf" ? "print" : preset) as "print" | "x4" | "a2b",
          pages: state.pages,
          spreadPageIds: app.spread().map(page => page.id),
          bleed: state.bleed,
          cropMarks: state.marks,
          title: app.doc.title
        },
        rasterizeArt
      );
      step(94, "Finishing PDF…");
      download(bytes, filename, "application/pdf");
    } else if (preset === "png") {
      step(76, "Rasterising spread…");
      const artwork = renderSpreadToCanvas(app.doc, app.layout.frames, app.spread(), Math.max(1, state.dpi / 72), {
        bleed: state.bleed,
        marks: state.marks
      });
      const blob = await new Promise<Blob | null>(resolve => artwork.toBlob(result => resolve(result), "image/png"));
      if (!blob) throw new Error("Could not rasterise the spread.");
      download(new Uint8Array(await blob.arrayBuffer()), filename, "image/png");
    } else if (preset === "html") {
      step(80, "Writing HTML…");
      download(buildHtml(app), filename, "text/html");
    } else if (preset === "text") {
      step(84, "Writing plain text…");
      download(buildPlainText(app), filename, "text/plain;charset=utf-8");
    } else {
      step(80, "Packaging document…");
      const payload = {
        format: "designcraft-web",
        version: "0.21.1-web",
        savedAt: new Date().toISOString(),
        document: app.doc
      };
      download(JSON.stringify(payload, null, 2), filename, "application/json");
    }
    step(100, `Export complete — ${filename}`);
    app.toast(`Export complete: ${filename}`);
  } catch (error) {
    step(100, `Export failed — ${error instanceof Error ? error.message : String(error)}`);
    app.toast("Export failed.");
  } finally {
    state.exporting = false;
    renderExportView(app, host, onBack);
  }
}
