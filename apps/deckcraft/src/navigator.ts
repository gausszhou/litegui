import { icon } from "./icons";
import { paintSlideCanvas } from "./render";
import type { Deck, Theme } from "./types";

export interface NavigatorHooks {
  deck: () => Deck;
  slideIndex: () => number;
  theme: () => Theme;
  search: () => string;
  collapsedSections: () => Set<string>;
  onSelect: (index: number) => void;
  onContextMenu: (index: number, x: number, y: number) => void;
  onMove: (from: number, to: number) => void;
  onToggleSection: (name: string) => void;
  onSearch: (value: string) => void;
  onAdd: () => void;
}

const THUMB_WIDTH = 190;
const THUMB_HEIGHT = Math.round((THUMB_WIDTH * 9) / 16);

export class SlideNavigator {
  private list: HTMLElement;
  private search: HTMLInputElement;
  private detail: HTMLElement;

  constructor(root: HTMLElement, private hooks: NavigatorHooks) {
    root.innerHTML = `
      <div class="dc-nav-head">
        <span class="dc-nav-title">Slides</span>
        <button type="button" class="dc-icon-btn" data-nav="add" title="New slide">${icon("plus", 14)}</button>
      </div>
      <div class="dc-nav-search">
        <span class="dc-nav-search__icon">${icon("search", 13)}</span>
        <input class="dc-nav-search__input" type="search" placeholder="Search slides" spellcheck="false" />
        <span class="dc-nav-search__count" data-nav="count"></span>
      </div>
      <div class="dc-nav-list" role="listbox" aria-label="Slides"></div>
      <div class="dc-nav-foot">
        <span class="dc-nav-foot__hint">Drag to reorder · Right-click for more</span>
      </div>`;
    this.list = root.querySelector<HTMLElement>(".dc-nav-list")!;
    this.search = root.querySelector<HTMLInputElement>(".dc-nav-search__input")!;
    this.detail = root.querySelector<HTMLElement>('[data-nav="count"]')!;

    this.search.addEventListener("input", () => {
      this.hooks.onSearch(this.search.value);
      this.renderList();
    });
    root.querySelector<HTMLElement>('[data-nav="add"]')?.addEventListener("click", () => this.hooks.onAdd());
    this.renderList();
  }

  render(): void {
    if (this.search.value !== this.hooks.search()) this.search.value = this.hooks.search();
    this.renderList();
  }

  private renderList(): void {
    const deck = this.hooks.deck();
    const search = this.hooks.search().trim().toLowerCase();
    const collapsed = this.hooks.collapsedSections();
    const selectedIndex = this.hooks.slideIndex();
    const matches = deck.slides
      .map((slide, index) => ({ slide, index }))
      .filter(({ slide }) => {
        if (!search) return true;
        const title = slide.elements.find(element => element.placeholder === "title")?.text?.content ?? "";
        const body = slide.elements.map(element => element.text?.content ?? "").join(" ");
        return `${title} ${body} ${slide.notes} ${slide.section}`.toLowerCase().includes(search);
      });

    if (!matches.length) {
      this.list.innerHTML = `<div class="dc-nav-empty">No slides match “${escapeText(this.hooks.search())}”.</div>`;
      this.detail.textContent = "0";
      return;
    }

    this.detail.textContent = search ? `${matches.length}/${deck.slides.length}` : String(deck.slides.length);

    let html = "";
    let currentSection = "";
    let sectionOpen = true;
    const flushSection = () => {
      if (currentSection) {
        html += `</div></section>`;
      }
    };

    for (const { slide, index } of matches) {
      if (slide.section !== currentSection) {
        flushSection();
        currentSection = slide.section;
        sectionOpen = !collapsed.has(currentSection);
        const sectionCount = matches.filter(item => item.slide.section === currentSection).length;
        html += `<section class="dc-nav-section ${sectionOpen ? "" : "is-collapsed"}">
          <button type="button" class="dc-nav-section__head" data-section="${escapeText(currentSection)}">
            <span class="dc-nav-section__chevron">${icon("chevronDown", 11)}</span>
            <span class="dc-nav-section__name">${escapeText(currentSection)}</span>
            <span class="dc-nav-section__count">${sectionCount}</span>
          </button>
          <div class="dc-nav-section__body">`;
      }
      const selected = index === selectedIndex;
      const hasAnimation = slide.elements.some(element => element.animation);
      const hasComment = slide.comments.length > 0;
      html += `<div class="dc-slide-row ${selected ? "is-selected" : ""} ${
        slide.hidden ? "is-hidden" : ""
      }" role="option"
          aria-selected="${selected}" data-index="${index}" draggable="true" tabindex="0">
        <span class="dc-slide-row__number">${index + 1}</span>
        <span class="dc-slide-row__frame">
          <canvas class="dc-slide-row__canvas" width="${THUMB_WIDTH * 2}" height="${THUMB_HEIGHT * 2}"></canvas>
          <span class="dc-slide-row__badges">
            ${hasAnimation ? `<span class="dc-slide-badge" title="Has animation">${icon("star", 9)}</span>` : ""}
            ${
              hasComment
                ? `<span class="dc-slide-badge dc-slide-badge--comment" title="Has comments">${icon(
                    "comment",
                    9
                  )}</span>`
                : ""
            }
            ${
              slide.hidden
                ? `<span class="dc-slide-badge dc-slide-badge--hidden" title="Hidden slide">${icon("eyeOff", 9)}</span>`
                : ""
            }
          </span>
        </span>
      </div>`;
      if (!sectionOpen) {
        // 折叠时仍然渲染，交给 CSS 隐藏，保持拖放索引稳定。
      }
    }
    flushSection();
    this.list.innerHTML = html;

    this.paintThumbnails(
      deck,
      matches.map(match => match.index)
    );
    this.bindRows();
    this.list
      .querySelector<HTMLElement>(`.dc-slide-row[data-index="${selectedIndex}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }

  private paintThumbnails(deck: Deck, indices: number[]): void {
    for (const index of indices) {
      const row = this.list.querySelector<HTMLElement>(`.dc-slide-row[data-index="${index}"]`);
      const canvas = row?.querySelector<HTMLCanvasElement>(".dc-slide-row__canvas");
      const slide = deck.slides[index];
      if (!canvas || !slide) continue;
      paintSlideCanvas(canvas, slide, deck, THUMB_WIDTH, THUMB_HEIGHT, "thumb", 1.5);
    }
  }

  private bindRows(): void {
    this.list.querySelectorAll<HTMLElement>(".dc-slide-row").forEach(row => {
      const index = Number(row.dataset["index"]);
      row.addEventListener("click", () => this.hooks.onSelect(index));
      row.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          this.hooks.onSelect(index);
        }
      });
      row.addEventListener("contextmenu", event => {
        event.preventDefault();
        this.hooks.onSelect(index);
        this.hooks.onContextMenu(index, event.clientX, event.clientY);
      });
      row.addEventListener("dragstart", event => {
        event.dataTransfer?.setData("text/plain", String(index));
        if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
        row.classList.add("is-dragging");
      });
      row.addEventListener("dragend", () => row.classList.remove("is-dragging"));
      row.addEventListener("dragover", event => {
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
        row.classList.add("is-drop-before");
      });
      row.addEventListener("dragleave", () => row.classList.remove("is-drop-before"));
      row.addEventListener("drop", event => {
        event.preventDefault();
        row.classList.remove("is-drop-before");
        const from = Number(event.dataTransfer?.getData("text/plain"));
        if (!Number.isNaN(from)) this.hooks.onMove(from, index);
      });
    });

    this.list.querySelectorAll<HTMLElement>(".dc-nav-section__head").forEach(head => {
      head.addEventListener("click", () => {
        const name = head.dataset["section"] ?? "";
        this.hooks.onToggleSection(name);
        this.renderList();
      });
    });
  }
}

function escapeText(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
