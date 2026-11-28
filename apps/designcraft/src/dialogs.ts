import type { AppApi } from "./app-api";
import { newId, countWords, storyById } from "./document";
import { formatPica, formatPt } from "./color";
import { escapeHtml, field, openModal, section, toast } from "./ui";
import { icon } from "./icons";
import type { Paragraph, ParagraphStyle } from "./types";

/* ------------------------------------------------------------------ */
/* Story editor                                                        */
/* ------------------------------------------------------------------ */

export function openStoryEditor(app: AppApi): void {
  const frame = app.activeFrame();
  if (!frame || frame.kind !== "text" || !frame.storyId) {
    toast("Select a text frame to edit its story.");
    return;
  }
  const story = storyById(app.doc, frame.storyId);
  if (!story) return;
  const paragraphs: Paragraph[] = story.paragraphs.map(paragraph => ({
    ...paragraph,
    runs: paragraph.runs.map(run => ({ ...run }))
  }));
  const styleOptions = (selected: string) =>
    app.doc.paragraphStyles
      .map(
        style =>
          `<option value="${style.id}" ${style.id === selected ? "selected" : ""}>${escapeHtml(style.name)}</option>`
      )
      .join("");

  const rowsHtml = () =>
    paragraphs
      .map(
        (paragraph, index) => `<div class="dc-story-row" data-story-index="${index}">
          <div class="dc-story-row-head">
            <span class="dc-story-para">¶ ${index + 1}</span>
            <select class="dc-select dc-select--tiny" data-story-style="${index}">${styleOptions(
          paragraph.styleId
        )}</select>
            <span class="dc-spacer"></span>
            <button class="dc-icon-btn" data-story-delete="${index}" title="Delete paragraph" ${
          paragraphs.length <= 1 ? "disabled" : ""
        }>${icon("trash", 13)}</button>
          </div>
          <textarea class="dc-textarea dc-story-text" data-story-text="${index}" rows="${Math.min(
          6,
          Math.max(2, Math.ceil(paragraph.text.length / 64))
        )}" spellcheck="false">${escapeHtml(paragraph.text)}</textarea>
        </div>`
      )
      .join("");

  const totalWords = paragraphs.reduce((count, paragraph) => count + countWords(paragraph.text), 0);
  const modal = openModal({
    title: "Story Editor",
    subtitle: `${story.name} · ${paragraphs.length} paragraphs · ${totalWords} words`,
    width: 640,
    body: `<div class="dc-story-editor"><div class="dc-story-rows">${rowsHtml()}</div>
      <button class="dc-wide-btn dc-wide-btn--ghost" data-story-add>${icon("plus", 13)} Add paragraph</button>
    </div>`,
    footer: `<span class="dc-modal-hint">Paragraph breaks are preserved. Character runs stay on unchanged text.</span>
      <span class="dc-spacer"></span>
      <button class="dc-btn" data-modal-cancel>Cancel</button>
      <button class="dc-btn dc-btn--primary" data-story-apply>Apply</button>`
  });

  const body = modal.root.querySelector<HTMLElement>(".dc-story-editor");
  if (!body) return;
  const refresh = () => {
    const host = body.querySelector<HTMLElement>(".dc-story-rows");
    if (host) host.innerHTML = rowsHtml();
    const subtitle = modal.root.querySelector<HTMLElement>(".dc-modal-head p");
    if (subtitle) {
      subtitle.textContent = `${story.name} · ${paragraphs.length} paragraphs · ${paragraphs.reduce(
        (count, paragraph) => count + countWords(paragraph.text),
        0
      )} words`;
    }
    body.querySelectorAll<HTMLTextAreaElement>("[data-story-text]").forEach(textarea => {
      textarea.addEventListener("input", () => {
        const index = Number(textarea.dataset.storyText);
        paragraphs[index].text = textarea.value;
        const runs = paragraphs[index].runs.filter(run => run.end <= textarea.value.length);
        paragraphs[index].runs = runs;
      });
    });
    body.querySelectorAll<HTMLSelectElement>("[data-story-style]").forEach(select => {
      select.addEventListener("change", () => {
        paragraphs[Number(select.dataset.storyStyle)].styleId = select.value;
      });
    });
    body.querySelectorAll<HTMLElement>("[data-story-delete]").forEach(button => {
      button.addEventListener("click", () => {
        if (paragraphs.length <= 1) return;
        paragraphs.splice(Number(button.dataset.storyDelete), 1);
        refresh();
      });
    });
  };

  body.querySelectorAll<HTMLTextAreaElement>("[data-story-text]").forEach(textarea => {
    textarea.addEventListener("input", () => {
      const index = Number(textarea.dataset.storyText);
      paragraphs[index].text = textarea.value;
      paragraphs[index].runs = paragraphs[index].runs.filter(run => run.end <= textarea.value.length);
    });
  });
  body.querySelectorAll<HTMLSelectElement>("[data-story-style]").forEach(select => {
    select.addEventListener("change", () => {
      paragraphs[Number(select.dataset.storyStyle)].styleId = select.value;
    });
  });
  body.querySelectorAll<HTMLElement>("[data-story-delete]").forEach(button => {
    button.addEventListener("click", () => {
      if (paragraphs.length <= 1) return;
      paragraphs.splice(Number(button.dataset.storyDelete), 1);
      refresh();
    });
  });
  body.querySelector<HTMLElement>("[data-story-add]")?.addEventListener("click", () => {
    const styleId = paragraphs[paragraphs.length - 1]?.styleId ?? "style-basic";
    paragraphs.push({ id: newId("p"), styleId, text: "New paragraph.", runs: [] });
    refresh();
    const textareas = body.querySelectorAll<HTMLTextAreaElement>("[data-story-text]");
    textareas[textareas.length - 1]?.focus();
  });
  modal.root.querySelector("[data-modal-cancel]")?.addEventListener("click", modal.close);
  modal.root.querySelector("[data-story-apply]")?.addEventListener("click", () => {
    app.updateStoryParagraphs(frame.id, paragraphs);
    modal.close();
    app.toast("Story updated and recomposed.");
  });
}

/* ------------------------------------------------------------------ */
/* Paragraph style editor                                              */
/* ------------------------------------------------------------------ */

const FONT_CHOICES: Array<[string, string]> = [
  ["Times-Roman", "Times Roman"],
  ["Times-Bold", "Times Bold"],
  ["Times-Italic", "Times Italic"],
  ["Times-BoldItalic", "Times Bold Italic"],
  ["Helvetica", "Helvetica"],
  ["Helvetica-Bold", "Helvetica Bold"],
  ["Helvetica-Oblique", "Helvetica Oblique"],
  ["Helvetica-BoldOblique", "Helvetica Bold Oblique"]
];

export function openStyleEditor(app: AppApi, styleId?: string): void {
  const existing = styleId ? app.doc.paragraphStyles.find(style => style.id === styleId) : null;
  const base = existing ?? app.selectedStyle() ?? app.doc.paragraphStyles[0];
  const isNew = !existing;
  const draft: ParagraphStyle = {
    ...base,
    id: existing?.id ?? "draft",
    name: existing?.name ?? "New Style"
  };
  const fontOptions = FONT_CHOICES.map(
    ([value, label]) => `<option value="${value}" ${draft.font === value ? "selected" : ""}>${label}</option>`
  ).join("");
  const swatchOptions = app.doc.swatches
    .map(
      swatch =>
        `<option value="${swatch.id}" ${draft.fillId === swatch.id ? "selected" : ""}>${escapeHtml(
          swatch.name
        )}</option>`
    )
    .join("");
  const modal = openModal({
    title: isNew ? "New Paragraph Style" : `Edit Paragraph Style — ${existing?.name ?? ""}`,
    subtitle: isNew ? "Create a style once, apply it everywhere." : "Changes reflow every paragraph using this style.",
    width: 560,
    body: `<div class="dc-form">
      <label class="dc-field dc-field--stack"><span class="dc-field-label">Name</span>
        <input class="dc-input" data-style-dialog="name" value="${escapeHtml(draft.name)}" /></label>
      <div class="dc-grid2">
        <label class="dc-field dc-field--stack"><span class="dc-field-label">Font</span>
          <select class="dc-select" data-style-dialog="font">${fontOptions}</select></label>
        <label class="dc-field dc-field--stack"><span class="dc-field-label">Colour</span>
          <select class="dc-select" data-style-dialog="fillId">${swatchOptions}</select></label>
      </div>
      <div class="dc-grid3">
        ${field(
          "Size",
          `<input class="dc-input dc-input--num" data-style-dialog="size" value="${formatPt(draft.size)}" />`
        )}
        ${field(
          "Leading",
          `<input class="dc-input dc-input--num" data-style-dialog="leading" value="${formatPt(draft.leading)}" />`
        )}
        ${field(
          "Tracking",
          `<input class="dc-input dc-input--num" data-style-dialog="tracking" value="${formatPt(draft.tracking, 0)}" />`
        )}
      </div>
      <div class="dc-grid3">
        <label class="dc-field dc-field--stack"><span class="dc-field-label">Align</span>
          <select class="dc-select" data-style-dialog="align">
            ${(["left", "center", "right", "justify"] as const)
              .map(value => `<option value="${value}" ${draft.align === value ? "selected" : ""}>${value}</option>`)
              .join("")}
          </select></label>
        ${field(
          "First line",
          `<input class="dc-input dc-input--num" data-style-dialog="firstLineIndent" value="${formatPica(
            draft.firstLineIndent
          )}" />`
        )}
        <label class="dc-field dc-field--stack"><span class="dc-field-label">Composer</span>
          <select class="dc-select" data-style-dialog="composer">
            <option value="adobe" ${draft.composer === "adobe" ? "selected" : ""}>Adobe Paragraph</option>
            <option value="single" ${draft.composer === "single" ? "selected" : ""}>Single-line</option>
          </select></label>
      </div>
      <div class="dc-grid2">
        ${field(
          "Space before",
          `<input class="dc-input dc-input--num" data-style-dialog="spaceBefore" value="${formatPt(
            draft.spaceBefore
          )}" />`
        )}
        ${field(
          "Space after",
          `<input class="dc-input dc-input--num" data-style-dialog="spaceAfter" value="${formatPt(
            draft.spaceAfter
          )}" />`
        )}
      </div>
      <div class="dc-check-grid">
        <label class="dc-check"><input type="checkbox" data-style-dialog="hyphenate" ${
          draft.hyphenate ? "checked" : ""
        } /><span>Hyphenate</span></label>
        <label class="dc-check"><input type="checkbox" data-style-dialog="opticalMargin" ${
          draft.opticalMargin ? "checked" : ""
        } /><span>Optical margin alignment</span></label>
        <label class="dc-check"><input type="checkbox" data-style-dialog="ruleBelow" ${
          draft.ruleBelow ? "checked" : ""
        } /><span>Rule below</span></label>
      </div>
    </div>`,
    footer: `<button class="dc-btn" data-modal-cancel>Cancel</button><button class="dc-btn dc-btn--primary" data-style-save>${
      isNew ? "Create Style" : "Apply"
    }</button>`
  });

  modal.root.querySelector("[data-modal-cancel]")?.addEventListener("click", modal.close);
  modal.root.querySelector("[data-style-save]")?.addEventListener("click", () => {
    const read = (name: string) =>
      modal.root.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-style-dialog="${name}"]`);
    const patch: Partial<ParagraphStyle> = {
      name: read("name")?.value.trim() || draft.name,
      font: (read("font")?.value ?? draft.font) as ParagraphStyle["font"],
      fillId: read("fillId")?.value ?? draft.fillId,
      size: Number(read("size")?.value ?? draft.size),
      leading: Number(read("leading")?.value ?? draft.leading),
      tracking: Number(read("tracking")?.value ?? draft.tracking),
      align: (read("align")?.value ?? draft.align) as ParagraphStyle["align"],
      composer: (read("composer")?.value ?? draft.composer) as ParagraphStyle["composer"],
      firstLineIndent: Number(read("firstLineIndent")?.value ?? draft.firstLineIndent),
      spaceBefore: Number(read("spaceBefore")?.value ?? draft.spaceBefore),
      spaceAfter: Number(read("spaceAfter")?.value ?? draft.spaceAfter)
    };
    const check = (name: string) =>
      Boolean(modal.root.querySelector<HTMLInputElement>(`[data-style-dialog="${name}"]`)?.checked);
    patch.hyphenate = check("hyphenate");
    patch.opticalMargin = check("opticalMargin");
    patch.ruleBelow = check("ruleBelow");
    if (!Number.isFinite(patch.size) || (patch.size ?? 0) < 1) patch.size = draft.size;
    if (!Number.isFinite(patch.leading) || (patch.leading ?? 0) < 1) patch.leading = draft.leading;
    if (isNew) app.addParagraphStyle(patch);
    else app.updateStylePatch(patch);
    modal.close();
    app.toast(isNew ? `Created paragraph style “${patch.name}”.` : `Paragraph style “${patch.name}” updated.`);
  });
}

/* ------------------------------------------------------------------ */
/* Character / object style creators                                   */
/* ------------------------------------------------------------------ */

export function openCharacterStyleCreator(app: AppApi): void {
  const baseOptions = app.doc.characterStyles
    .map(style => `<option value="${style.id}">${escapeHtml(style.name)}</option>`)
    .join("");
  const modal = openModal({
    title: "New Character Style",
    subtitle: "Character styles emphasise a run of text.",
    width: 440,
    body: `<div class="dc-form">
      <label class="dc-field dc-field--stack"><span class="dc-field-label">Name</span><input class="dc-input" data-char-name value="Emphasis" /></label>
      <label class="dc-field dc-field--stack"><span class="dc-field-label">Based on</span><select class="dc-select" data-char-base>${baseOptions}</select></label>
    </div>`,
    footer: `<button class="dc-btn" data-modal-cancel>Cancel</button><button class="dc-btn dc-btn--primary" data-char-save>Create Style</button>`
  });
  modal.root.querySelector("[data-modal-cancel]")?.addEventListener("click", modal.close);
  modal.root.querySelector("[data-char-save]")?.addEventListener("click", () => {
    const name = modal.root.querySelector<HTMLInputElement>("[data-char-name]")?.value.trim() || "Emphasis";
    const baseId = modal.root.querySelector<HTMLSelectElement>("[data-char-base]")?.value ?? "char-italic";
    app.addCharacterStyle(name, baseId);
    modal.close();
  });
}

export function openObjectStyleCreator(app: AppApi): void {
  const baseOptions = app.objectStyles
    .map(style => `<option value="${style.id}">${escapeHtml(style.name)}</option>`)
    .join("");
  const modal = openModal({
    title: "New Object Style",
    subtitle: "Apply fill, stroke and weight to frames in one click.",
    width: 440,
    body: `<div class="dc-form">
      <label class="dc-field dc-field--stack"><span class="dc-field-label">Name</span><input class="dc-input" data-object-name value="Framed image" /></label>
      <label class="dc-field dc-field--stack"><span class="dc-field-label">Based on</span><select class="dc-select" data-object-base>${baseOptions}</select></label>
    </div>`,
    footer: `<button class="dc-btn" data-modal-cancel>Cancel</button><button class="dc-btn dc-btn--primary" data-object-save>Create Style</button>`
  });
  modal.root.querySelector("[data-modal-cancel]")?.addEventListener("click", modal.close);
  modal.root.querySelector("[data-object-save]")?.addEventListener("click", () => {
    const name = modal.root.querySelector<HTMLInputElement>("[data-object-name]")?.value.trim() || "Object style";
    const baseId = modal.root.querySelector<HTMLSelectElement>("[data-object-base]")?.value ?? "";
    app.addObjectStyle(name, baseId);
    modal.close();
  });
}

/* ------------------------------------------------------------------ */
/* Text frame options                                                  */
/* ------------------------------------------------------------------ */

export function openFrameOptions(app: AppApi): void {
  const frame = app.activeFrame();
  if (!frame || frame.kind !== "text") {
    toast("Select a text frame first.");
    return;
  }
  const inset = frame.inset ?? [0, 0, 0, 0];
  const modal = openModal({
    title: "Text Frame Options",
    subtitle: frame.name,
    width: 480,
    body: `<div class="dc-form">
      <div class="dc-grid2">
        ${field(
          "Columns",
          `<input class="dc-input dc-input--num" data-frame-dialog="columns" value="${
            frame.columns ?? 1
          }" min="1" max="8" />`
        )}
        ${field(
          "Gutter",
          `<input class="dc-input" data-frame-dialog="gutter" value="${formatPica(frame.gutter ?? 12)}" />`
        )}
      </div>
      <div class="dc-grid2">
        ${field(
          "Inset top",
          `<input class="dc-input" data-frame-dialog="inset-top" value="${formatPica(inset[0])}" />`
        )}
        ${field(
          "Inset right",
          `<input class="dc-input" data-frame-dialog="inset-right" value="${formatPica(inset[1])}" />`
        )}
        ${field(
          "Inset bottom",
          `<input class="dc-input" data-frame-dialog="inset-bottom" value="${formatPica(inset[2])}" />`
        )}
        ${field(
          "Inset left",
          `<input class="dc-input" data-frame-dialog="inset-left" value="${formatPica(inset[3])}" />`
        )}
      </div>
      <label class="dc-field dc-field--stack"><span class="dc-field-label">Vertical alignment</span>
        <select class="dc-select" data-frame-dialog="valign">
          <option value="top" ${
            frame.verticalAlign !== "center" && frame.verticalAlign !== "bottom" ? "selected" : ""
          }>Top</option>
          <option value="center" ${frame.verticalAlign === "center" ? "selected" : ""}>Centre</option>
          <option value="bottom" ${frame.verticalAlign === "bottom" ? "selected" : ""}>Bottom</option>
        </select></label>
      <label class="dc-check"><input type="checkbox" data-frame-dialog="baseline" ${
        frame.alignBaseline ? "checked" : ""
      } /><span>Align to baseline grid</span></label>
    </div>`,
    footer: `<button class="dc-btn" data-modal-cancel>Cancel</button><button class="dc-btn dc-btn--primary" data-frame-save>Apply</button>`
  });
  modal.root.querySelector("[data-modal-cancel]")?.addEventListener("click", modal.close);
  modal.root.querySelector("[data-frame-save]")?.addEventListener("click", () => {
    const read = (name: string) =>
      modal.root.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-frame-dialog="${name}"]`);
    const columns = Number(read("columns")?.value ?? frame.columns ?? 1);
    const gutter = Number(read("gutter")?.value ?? "");
    const insetValues = (["top", "right", "bottom", "left"] as const).map(side =>
      Number(read(`inset-${side}`)?.value ?? "")
    );
    app.updateFramePatch({
      columns: Number.isFinite(columns) ? Math.min(8, Math.max(1, Math.round(columns))) : 1,
      gutter: Number.isFinite(gutter) ? gutter : 0,
      inset: insetValues.map(value => (Number.isFinite(value) ? value : 0)) as [number, number, number, number],
      verticalAlign: (read("valign")?.value ?? "top") as "top" | "center" | "bottom",
      alignBaseline: Boolean(modal.root.querySelector<HTMLInputElement>('[data-frame-dialog="baseline"]')?.checked)
    });
    modal.close();
  });
}

/* ------------------------------------------------------------------ */
/* Preflight                                                           */
/* ------------------------------------------------------------------ */

export function openPreflight(app: AppApi): void {
  const issues = app.layout.issues.slice();
  const spotCount = app.doc.swatches.filter(swatch => swatch.kind === "spot").length;
  const rows = issues
    .map(
      issue => `<div class="dc-preflight-row dc-preflight-row--${issue.severity}">
        <span class="dc-preflight-icon">${icon(
          issue.severity === "error" ? "close" : issue.severity === "warning" ? "info" : "check",
          14
        )}</span>
        <span class="dc-preflight-message">${escapeHtml(issue.message)}</span>
        ${issue.frameId ? `<button class="dc-text-btn" data-preflight-frame="${issue.frameId}">Show</button>` : ""}
      </div>`
    )
    .join("");
  const none = issues.length === 0;
  const modal = openModal({
    title: "Preflight",
    subtitle: `${issues.length === 0 ? "No errors" : `${issues.length} issue${issues.length === 1 ? "" : "s"}`} · ${
      app.doc.pages.length
    } pages · A4`,
    width: 560,
    body: `<div class="dc-preflight">
      ${
        none
          ? `<div class="dc-preflight-clean">${icon(
              "check",
              22
            )}<div><b>No errors</b><p>Text fits every frame, all links resolve and the PDF has selectable type.</p></div></div>`
          : rows
      }
      ${section(
        "Checks",
        `<div class="dc-check-list">
          <div><span>Overset text</span><b>${
            issues.filter(issue => issue.message.toLowerCase().includes("overset")).length
          }</b></div>
          <div><span>Empty frames</span><b>${
            issues.filter(issue => issue.message.toLowerCase().includes("empty")).length
          }</b></div>
          <div><span>Spot inks</span><b>${spotCount}</b></div>
          <div><span>Bleed</span><b>${formatPica(app.doc.bleed)}</b></div>
          <div><span>Colour</span><b>CMYK</b></div>
          <div><span>Fonts</span><b>Base-14</b></div>
        </div>`
      )}
    </div>`,
    footer: `<span class="dc-modal-hint">Preflight runs on the live composition.</span><span class="dc-spacer"></span><button class="dc-btn dc-btn--primary" data-modal-cancel>Done</button>`
  });
  modal.root.querySelector("[data-modal-cancel]")?.addEventListener("click", modal.close);
  modal.root.querySelectorAll<HTMLElement>("[data-preflight-frame]").forEach(button => {
    button.addEventListener("click", () => {
      const id = button.dataset.preflightFrame;
      if (id) {
        app.selectFrame(id);
        modal.close();
      }
    });
  });
}

/* ------------------------------------------------------------------ */
/* Agent console                                                       */
/* ------------------------------------------------------------------ */

export function openAgentConsole(app: AppApi): void {
  const commands = app.agentCommandList();
  const modal = openModal({
    title: "Agent Console",
    subtitle: "JSON control channel · every panel and action is scriptable",
    width: 660,
    body: `<div class="dc-agent">
      <div class="dc-agent-chips">${commands
        .map(
          command =>
            `<button class="dc-agent-chip" data-agent-command="${escapeHtml(command)}">${escapeHtml(command)}</button>`
        )
        .join("")}</div>
      <textarea class="dc-textarea dc-agent-input" spellcheck="false">{"command":"getDocument"}</textarea>
      <div class="dc-agent-bar">
        <span>Run a command object, for example <code>{"command":"select","id":"frame-pull-quote"}</code></span>
        <span class="dc-spacer"></span>
        <button class="dc-btn dc-btn--primary" data-agent-run>Run</button>
      </div>
      <pre class="dc-agent-output" data-agent-output>Ready.</pre>
    </div>`,
    footer: `<span class="dc-modal-hint">The same channel is exposed as <code>window.designcraft.run()</code>.</span>`
  });
  const input = modal.root.querySelector<HTMLTextAreaElement>(".dc-agent-input");
  const output = modal.root.querySelector<HTMLElement>("[data-agent-output]");
  modal.root.querySelectorAll<HTMLElement>("[data-agent-command]").forEach(chip => {
    chip.addEventListener("click", () => {
      if (input) input.value = `{"command":"${chip.dataset.agentCommand}"}`;
    });
  });
  modal.root.querySelector("[data-agent-run]")?.addEventListener("click", async () => {
    if (!input || !output) return;
    output.textContent = "Running…";
    try {
      const result = await app.runAgentCommand(input.value);
      output.textContent = JSON.stringify(result, null, 2);
    } catch (error) {
      output.textContent = `Error: ${error instanceof Error ? error.message : String(error)}`;
    }
  });
}

/* ------------------------------------------------------------------ */
/* Swatch editor                                                       */
/* ------------------------------------------------------------------ */

export function openSwatchEditor(app: AppApi): void {
  const modal = openModal({
    title: "New Swatch",
    subtitle: "Process builds and spot inks are both just named swatches.",
    width: 460,
    body: `<div class="dc-form">
      <label class="dc-field dc-field--stack"><span class="dc-field-label">Name</span><input class="dc-input" data-swatch-name value="Deep Teal" /></label>
      <div class="dc-grid4">
        ${field("C", `<input class="dc-input dc-input--num" data-swatch-c value="80" min="0" max="100" />`)}
        ${field("M", `<input class="dc-input dc-input--num" data-swatch-m value="35" min="0" max="100" />`)}
        ${field("Y", `<input class="dc-input dc-input--num" data-swatch-y value="30" min="0" max="100" />`)}
        ${field("K", `<input class="dc-input dc-input--num" data-swatch-k value="15" min="0" max="100" />`)}
      </div>
      <div class="dc-swatch-preview-row">
        <span class="dc-swatch-preview" data-swatch-preview style="background:#2d7d78"></span>
        <label class="dc-check"><input type="checkbox" data-swatch-spot /><span>Spot colour (Separation in PDF)</span></label>
      </div>
    </div>`,
    footer: `<button class="dc-btn" data-modal-cancel>Cancel</button><button class="dc-btn dc-btn--primary" data-swatch-save>Add Swatch</button>`
  });
  const value = (name: string) =>
    Number(modal.root.querySelector<HTMLInputElement>(`[data-swatch-${name}]`)?.value ?? 0);
  const update = () => {
    const preview = modal.root.querySelector<HTMLElement>("[data-swatch-preview]");
    if (!preview) return;
    const c = Math.max(0, Math.min(100, value("c"))) / 100;
    const m = Math.max(0, Math.min(100, value("m"))) / 100;
    const y = Math.max(0, Math.min(100, value("y"))) / 100;
    const k = Math.max(0, Math.min(100, value("k"))) / 100;
    preview.style.background = `rgb(${Math.round(255 * (1 - c) * (1 - k))} ${Math.round(
      255 * (1 - m) * (1 - k)
    )} ${Math.round(255 * (1 - y) * (1 - k))})`;
  };
  modal.root.querySelectorAll<HTMLInputElement>(".dc-input").forEach(input => input.addEventListener("input", update));
  modal.root.querySelector("[data-modal-cancel]")?.addEventListener("click", modal.close);
  modal.root.querySelector("[data-swatch-save]")?.addEventListener("click", () => {
    const name = modal.root.querySelector<HTMLInputElement>("[data-swatch-name]")?.value.trim() || "Swatch";
    app.addSwatch(
      name,
      {
        c: Math.max(0, Math.min(100, value("c"))),
        m: Math.max(0, Math.min(100, value("m"))),
        y: Math.max(0, Math.min(100, value("y"))),
        k: Math.max(0, Math.min(100, value("k")))
      },
      Boolean(modal.root.querySelector<HTMLInputElement>("[data-swatch-spot]")?.checked)
    );
    modal.close();
  });
}

/* ------------------------------------------------------------------ */
/* Shortcuts                                                           */
/* ------------------------------------------------------------------ */

export function openShortcuts(app: AppApi): void {
  void app;
  const rows: Array<[string, string]> = [
    ["V / A", "Selection / Direct selection"],
    ["T", "Type tool"],
    ["R / E", "Rectangle / Ellipse"],
    ["M", "Rectangle frame"],
    ["H / Z", "Hand / Zoom"],
    ["Space + drag", "Pan the canvas"],
    ["⌘ + / ⌘ −", "Zoom in / out"],
    ["⌘0 / ⌘1", "Fit spread / Actual size"],
    ["W", "Preview mode"],
    ["⌘Z / ⇧⌘Z", "Undo / Redo"],
    ["⌘C / ⌘V / ⌘D", "Copy / Paste / Duplicate"],
    ["Delete", "Delete selection"],
    ["Arrow keys", "Nudge 1 pt (⇧ 10 pt)"],
    ["⌘S", "Save .designcraft"],
    ["⌘E", "Export"],
    ["Esc", "Deselect / cancel linking"]
  ];
  openModal({
    title: "Keyboard Shortcuts",
    subtitle: "DesignCraft web demo",
    width: 520,
    body: `<div class="dc-shortcuts">${rows
      .map(([keys, label]) => `<div><kbd>${keys}</kbd><span>${label}</span></div>`)
      .join("")}</div>`,
    footer: `<button class="dc-btn dc-btn--primary" data-modal-cancel>Done</button>`,
    onMount: (root, close) => root.querySelector("[data-modal-cancel]")?.addEventListener("click", close)
  });
}

export function openAbout(app: AppApi): void {
  void app;
  openModal({
    title: "About DesignCraft",
    subtitle: "Page layout and publishing, rebuilt for the web",
    width: 480,
    body: `<div class="dc-about">
      <div class="dc-about-mark">DC</div>
      <p>DesignCraft is a page-layout workbench for magazines, brochures and books: faces and parent pages, threaded stories, paragraph styles, CMYK swatches, text wrap and a Knuth–Plass paragraph composer.</p>
      <p>This web demo is built with LiteGUI's framework-free DOM toolkit. Export writes real selectable-text PDFs, PNG and HTML.</p>
      <p class="dc-about-meta">Version 0.21.1-web · ${app.doc.pages.length} pages · ${app.doc.frames.length} frames</p>
    </div>`,
    footer: `<span class="dc-spacer"></span><button class="dc-btn dc-btn--primary" data-modal-cancel>Close</button>`,
    onMount: (root, close) => root.querySelector("[data-modal-cancel]")?.addEventListener("click", close)
  });
}
