/**
 * 放映模式：全屏画布 + 切换动画 + 逐元素入场 + 演讲者视图。
 * 演示文稿数据保持只读，放映结束通过回调把排练计时交回主程序。
 */
import { icon } from "./icons";
import { renderSlide } from "./render";
import type { Deck, Slide, TransitionId } from "./types";

export interface ShowOptions {
  presenter: boolean;
  loop: boolean;
  rehearse: boolean;
}

export interface ShowResult {
  timings: number[];
  total: number;
}

export class Slideshow {
  private overlay: HTMLElement;
  private stage: HTMLElement;
  private canvas: HTMLCanvasElement;
  private index: number;
  private running = false;
  private raf = 0;
  private timerId = 0;
  private startedAt = performance.now();
  private slideStartedAt = performance.now();
  private pausedAt = 0;
  private pausedTotal = 0;
  private timings: number[];
  private blank: "black" | "white" | null = null;
  private showGrid = false;
  private pixelW = 0;
  private pixelH = 0;
  private numberBuffer = "";
  private nextPreview: HTMLCanvasElement | null = null;
  private notesEl: HTMLElement | null = null;
  private timerEl: HTMLElement | null = null;
  private counterEl: HTMLElement | null = null;

  constructor(
    private deck: Deck,
    startIndex: number,
    private options: ShowOptions,
    private onExit: (result: ShowResult) => void
  ) {
    this.index = startIndex;
    this.timings = deck.slides.map(() => 0);
    this.overlay = document.createElement("div");
    this.overlay.className = `dc-show ${options.presenter ? "has-presenter" : ""}`;
    this.overlay.innerHTML = `
      <div class="dc-show-stage">
        <canvas class="dc-show-canvas"></canvas>
      </div>
      <aside class="dc-presenter">
              <header class="dc-presenter__head">
                <span class="dc-presenter__timer" data-show="timer">00:00</span>
                <span class="dc-presenter__counter" data-show="counter">1 / 1</span>
                <button type="button" class="dc-btn dc-btn--small" data-show="end">End Show</button>
              </header>
              <section class="dc-presenter__next">
                <div class="dc-presenter__label">Next slide</div>
                <canvas class="dc-presenter__next-canvas"></canvas>
              </section>
              <section class="dc-presenter__notes">
                <div class="dc-presenter__label">Speaker notes</div>
                <div class="dc-presenter__notes-body" data-show="notes"></div>
              </section>
              <footer class="dc-presenter__foot">
                <button type="button" class="dc-btn dc-btn--small" data-show="prev">${icon(
                  "prev",
                  13
                )} Previous</button>
                <button type="button" class="dc-btn dc-btn--small" data-show="pause">Pause</button>
                <button type="button" class="dc-btn dc-btn--small" data-show="reset">Reset</button>
                <button type="button" class="dc-btn dc-btn--small" data-show="next">Next ${icon("next", 13)}</button>
              </footer>
      </aside>
      <div class="dc-show-toolbar">
        <button type="button" class="dc-show-tool" data-show="prev" title="Previous (←)">${icon("prev", 16)}</button>
        <span class="dc-show-toolbar__counter" data-show="toolbar-counter">1 / 1</span>
        <button type="button" class="dc-show-tool" data-show="next" title="Next (→)">${icon("next", 16)}</button>
        <span class="dc-show-toolbar__sep"></span>
        <button type="button" class="dc-show-tool" data-show="black" title="Black screen (B)">${icon(
          "black",
          16
        )}</button>
        <button type="button" class="dc-show-tool" data-show="white" title="White screen (W)">${icon(
          "white",
          16
        )}</button>
        <button type="button" class="dc-show-tool" data-show="all" title="All slides (G)">${icon(
          "allSlides",
          16
        )}</button>
        <span class="dc-show-toolbar__sep"></span>
        <button type="button" class="dc-show-tool" data-show="presenter" title="Toggle presenter view">${icon(
          "presenter",
          16
        )}</button>
        <button type="button" class="dc-show-tool" data-show="end" title="End show (Esc)">${icon("close", 16)}</button>
      </div>
      <div class="dc-show-blank" hidden></div>
      <div class="dc-show-grid" hidden></div>`;
    this.stage = this.overlay.querySelector<HTMLElement>(".dc-show-stage")!;
    this.canvas = this.overlay.querySelector<HTMLCanvasElement>(".dc-show-canvas")!;
    this.nextPreview = this.overlay.querySelector<HTMLCanvasElement>(".dc-presenter__next-canvas");
    this.notesEl = this.overlay.querySelector<HTMLElement>('[data-show="notes"]');
    this.timerEl = this.overlay.querySelector<HTMLElement>('[data-show="timer"]');
    this.counterEl = this.overlay.querySelector<HTMLElement>('[data-show="counter"]');
    this.bind();
  }

  start(): void {
    document.body.appendChild(this.overlay);
    this.running = true;
    this.startedAt = performance.now();
    this.slideStartedAt = performance.now();
    this.stage.classList.add("is-visible");
    while (this.index < this.deck.slides.length - 1 && this.deck.slides[this.index].hidden) this.index += 1;
    document.addEventListener("fullscreenchange", this.onFullscreenChange);
    try {
      const request = this.overlay.requestFullscreen?.();
      request?.catch(() => undefined);
    } catch {
      // 无全屏权限时保持窗口内放映。
    }
    this.resize();
    this.updatePresenter();
    this.playTransition(null, this.current());
    this.timerId = window.setInterval(() => this.tick(), 500);
  }

  /* ---------------------------------------------------------------- 事件 */

  private bind(): void {
    this.overlay.addEventListener("click", event => {
      const target = (event.target as HTMLElement).closest<HTMLElement>("[data-show]");
      if (!target) return;
      const action = target.dataset["show"] ?? "";
      switch (action) {
        case "next":
          this.next();
          break;
        case "prev":
          this.prev();
          break;
        case "end":
          this.end();
          break;
        case "black":
          this.toggleBlank("black");
          break;
        case "white":
          this.toggleBlank("white");
          break;
        case "all":
          this.toggleGrid();
          break;
        case "presenter":
          this.overlay.classList.toggle("has-presenter");
          this.resize();
          this.updatePresenter();
          this.redraw();
          break;
        case "pause":
          this.togglePause();
          break;
        case "reset":
          this.resetTimer();
          break;
        default:
          break;
      }
    });
    window.addEventListener("keydown", this.onKeyDown, true);
    window.addEventListener("resize", this.onResize);
    this.overlay.querySelector<HTMLElement>(".dc-show-stage")?.addEventListener("click", event => {
      if ((event.target as HTMLElement).closest(".dc-show-toolbar")) return;
      this.next();
    });
  }

  private onResize = (): void => {
    if (!this.running) return;
    this.resize();
    this.redraw();
  };

  /** Firefox 会把 Esc 交给浏览器退出全屏，页面收不到 keydown，这里兜底结束放映。 */
  private onFullscreenChange = (): void => {
    if (this.running && !document.fullscreenElement) this.end();
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    if (!this.running) return;
    const key = event.key;
    if (/^[0-9]$/.test(key)) {
      this.numberBuffer += key;
      return;
    }
    if (key === "Enter" && this.numberBuffer) {
      const target = Number(this.numberBuffer) - 1;
      this.numberBuffer = "";
      if (target >= 0 && target < this.deck.slides.length) this.goTo(target);
      return;
    }
    this.numberBuffer = "";
    switch (key) {
      case "ArrowRight":
      case "ArrowDown":
      case " ":
      case "PageDown":
      case "n":
      case "N":
      case "Enter":
        event.preventDefault();
        this.next();
        return;
      case "ArrowLeft":
      case "ArrowUp":
      case "Backspace":
      case "PageUp":
      case "p":
      case "P":
        event.preventDefault();
        this.prev();
        return;
      case "Home":
        this.goTo(0);
        return;
      case "End":
        this.goTo(this.deck.slides.length - 1);
        return;
      case "b":
      case "B":
      case ".":
        this.toggleBlank("black");
        return;
      case "w":
      case "W":
      case ",":
        this.toggleBlank("white");
        return;
      case "g":
      case "G":
        this.toggleGrid();
        return;
      case "t":
      case "T":
        this.togglePause();
        return;
      case "r":
      case "R":
        this.resetTimer();
        return;
      case "Escape":
        event.preventDefault();
        if (this.showGrid) {
          this.toggleGrid();
          return;
        }
        if (this.blank) {
          this.clearBlank();
          return;
        }
        this.end();
        return;
      default:
        return;
    }
  };

  /* ---------------------------------------------------------------- 导航 */

  private current(): Slide {
    return this.deck.slides[this.index];
  }

  private nextVisibleIndex(from: number, direction: 1 | -1): number {
    let index = from + direction;
    while (index >= 0 && index < this.deck.slides.length && this.deck.slides[index].hidden) index += direction;
    return index >= 0 && index < this.deck.slides.length ? index : -1;
  }

  private next(): void {
    this.clearBlank();
    const target = this.nextVisibleIndex(this.index, 1);
    if (target === -1) {
      if (this.options.loop) {
        let first = 0;
        while (first < this.deck.slides.length && this.deck.slides[first].hidden) first += 1;
        if (first < this.deck.slides.length) this.navigate(first);
        else this.end();
      } else {
        this.end();
      }
      return;
    }
    this.navigate(target);
  }

  private prev(): void {
    this.clearBlank();
    const target = this.nextVisibleIndex(this.index, -1);
    if (target !== -1) this.navigate(target);
  }

  private goTo(index: number): void {
    if (index === this.index || !this.deck.slides[index] || this.deck.slides[index].hidden) return;
    this.navigate(index);
  }

  private navigate(index: number): void {
    const previous = this.index;
    this.recordTiming(previous);
    this.index = index;
    this.slideStartedAt = performance.now();
    this.updatePresenter();
    this.playTransition(this.deck.slides[previous], this.current());
  }

  private recordTiming(index: number): void {
    const elapsed = (performance.now() - this.slideStartedAt) / 1000;
    this.timings[index] = (this.timings[index] ?? 0) + elapsed;
  }

  /* ---------------------------------------------------------------- 尺寸 */

  private resize(): void {
    const presenterWidth = this.overlay.classList.contains("has-presenter") ? 360 : 0;
    const availableW = Math.max(320, window.innerWidth - presenterWidth);
    const availableH = Math.max(200, window.innerHeight);
    const scale = Math.min(availableW / this.deck.size.w, availableH / this.deck.size.h);
    const cssW = Math.max(1, Math.round(this.deck.size.w * scale));
    const cssH = Math.max(1, Math.round(this.deck.size.h * scale));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.pixelW = Math.round(cssW * dpr);
    this.pixelH = Math.round(cssH * dpr);
    this.canvas.width = this.pixelW;
    this.canvas.height = this.pixelH;
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    if (this.nextPreview) {
      const previewW = 320;
      const previewH = Math.round((previewW * this.deck.size.h) / this.deck.size.w);
      this.nextPreview.style.width = `${previewW}px`;
      this.nextPreview.style.height = `${previewH}px`;
      this.nextPreview.width = previewW * 2;
      this.nextPreview.height = previewH * 2;
    }
  }

  /* ---------------------------------------------------------------- 绘制 */

  private frame(slide: Slide, animationTime?: number): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    canvas.width = this.pixelW;
    canvas.height = this.pixelH;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.setTransform(this.pixelW / this.deck.size.w, 0, 0, this.pixelH / this.deck.size.h, 0, 0);
      renderSlide(ctx, slide, this.deck, { mode: "show", animationTime });
    }
    return canvas;
  }

  private drawBlank(): void {
    const blank = this.overlay.querySelector<HTMLElement>(".dc-show-blank");
    if (!blank) return;
    blank.hidden = !this.blank;
    blank.style.background = this.blank === "white" ? "#ffffff" : "#000000";
  }

  private toggleBlank(kind: "black" | "white"): void {
    this.blank = this.blank === kind ? null : kind;
    this.drawBlank();
  }

  private clearBlank(): void {
    if (!this.blank) return;
    this.blank = null;
    this.drawBlank();
  }

  private redraw(): void {
    const ctx = this.canvas.getContext("2d");
    if (!ctx) return;
    const frame = this.frame(this.current());
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.pixelW, this.pixelH);
    ctx.drawImage(frame, 0, 0);
  }

  private playTransition(previous: Slide | null, next: Slide): void {
    this.cancelAnimation();
    const ctx = this.canvas.getContext("2d");
    if (!ctx) return;
    const transition = next.transition as TransitionId;
    const duration = Math.max(0.15, next.transitionDuration) * 1000;
    if (!previous || transition === "none") {
      this.redraw();
      this.playEntrance(next);
      return;
    }
    const prevFrame = this.frame(previous);
    const nextFrame = this.frame(next);
    const started = performance.now();
    const animate = (now: number) => {
      if (!this.running) return;
      const progress = Math.min(1, (now - started) / duration);
      const eased = easeInOut(progress);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.pixelW, this.pixelH);
      drawTransition(ctx, prevFrame, nextFrame, transition, eased, this.pixelW, this.pixelH);
      if (progress < 1) {
        this.raf = requestAnimationFrame(animate);
      } else {
        this.redraw();
        this.playEntrance(next);
      }
    };
    this.raf = requestAnimationFrame(animate);
  }

  private playEntrance(slide: Slide): void {
    const animated = slide.elements.filter(element => element.animation && element.animation.category === "entrance");
    if (!animated.length) return;
    const total = animated.length * 0.22 + 1.0;
    const started = performance.now();
    const animate = (now: number) => {
      if (!this.running) return;
      const elapsed = (now - started) / 1000;
      const ctx = this.canvas.getContext("2d");
      if (ctx) {
        const frame = this.frame(slide, Math.min(elapsed, total));
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, this.pixelW, this.pixelH);
        ctx.drawImage(frame, 0, 0);
      }
      if (elapsed < total) this.raf = requestAnimationFrame(animate);
      else this.redraw();
    };
    this.raf = requestAnimationFrame(animate);
  }

  private cancelAnimation(): void {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  /* ---------------------------------------------------------------- 演讲者视图 */

  private updatePresenter(): void {
    const slide = this.current();
    if (this.counterEl) this.counterEl.textContent = `${this.index + 1} / ${this.deck.slides.length}`;
    const counts = this.overlay.querySelectorAll<HTMLElement>('[data-show="toolbar-counter"]');
    counts.forEach(node => (node.textContent = `${this.index + 1} / ${this.deck.slides.length}`));
    if (this.notesEl) {
      this.notesEl.textContent = slide.notes.trim() || "No speaker notes for this slide.";
    }
    if (this.nextPreview) {
      const nextIndex = this.nextVisibleIndex(this.index, 1);
      const next = nextIndex === -1 ? undefined : this.deck.slides[nextIndex];
      const ctx = this.nextPreview.getContext("2d");
      if (ctx) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, this.nextPreview.width, this.nextPreview.height);
        if (next) {
          ctx.setTransform(
            this.nextPreview.width / this.deck.size.w,
            0,
            0,
            this.nextPreview.height / this.deck.size.h,
            0,
            0
          );
          renderSlide(ctx, next, this.deck, { mode: "show" });
        } else {
          ctx.fillStyle = "#111";
          ctx.fillRect(0, 0, this.nextPreview.width, this.nextPreview.height);
          ctx.fillStyle = "#888";
          ctx.font = "700 44px system-ui";
          ctx.textAlign = "center";
          ctx.fillText("End of show", this.nextPreview.width / 2, this.nextPreview.height / 2);
        }
      }
    }
  }

  private tick(): void {
    if (!this.running) return;
    const now = performance.now();
    const total = this.pausedTotal + (this.pausedAt ? this.pausedAt - this.startedAt : now - this.startedAt);
    if (this.timerEl) this.timerEl.textContent = formatClock(total);
  }

  private togglePause(): void {
    const button = this.overlay.querySelector<HTMLElement>('[data-show="pause"]');
    if (this.pausedAt) {
      this.pausedTotal += performance.now() - this.pausedAt;
      this.pausedAt = 0;
      if (button) button.textContent = "Pause";
    } else {
      this.pausedAt = performance.now();
      if (button) button.textContent = "Resume";
    }
  }

  private resetTimer(): void {
    this.startedAt = performance.now();
    this.pausedAt = 0;
    this.pausedTotal = 0;
    this.slideStartedAt = performance.now();
    this.timings = this.deck.slides.map(() => 0);
    this.tick();
  }

  /* ---------------------------------------------------------------- 全部幻灯片 */

  private toggleGrid(): void {
    this.showGrid = !this.showGrid;
    const grid = this.overlay.querySelector<HTMLElement>(".dc-show-grid");
    if (!grid) return;
    grid.hidden = !this.showGrid;
    if (!this.showGrid) return;
    grid.innerHTML = `<div class="dc-show-grid__inner">${this.deck.slides
      .map(
        (_slide, index) =>
          `<button type="button" class="dc-show-grid__item ${
            index === this.index ? "is-current" : ""
          }" data-goto="${index}">
            <canvas data-thumb="${index}" width="320" height="180"></canvas>
            <span>${index + 1}</span>
          </button>`
      )
      .join("")}</div>`;
    grid.querySelectorAll<HTMLElement>("[data-goto]").forEach(item => {
      item.addEventListener("click", () => {
        const index = Number(item.dataset["goto"]);
        this.toggleGrid();
        this.goTo(index);
      });
    });
    grid.querySelectorAll<HTMLCanvasElement>("[data-thumb]").forEach(canvas => {
      const index = Number(canvas.dataset["thumb"]);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(canvas.width / this.deck.size.w, 0, 0, canvas.height / this.deck.size.h, 0, 0);
      renderSlide(ctx, this.deck.slides[index], this.deck, { mode: "thumb" });
    });
  }

  /* ---------------------------------------------------------------- 结束 */

  end(): void {
    if (!this.running) return;
    this.running = false;
    this.recordTiming(this.index);
    this.cancelAnimation();
    window.clearInterval(this.timerId);
    window.removeEventListener("keydown", this.onKeyDown, true);
    window.removeEventListener("resize", this.onResize);
    document.removeEventListener("fullscreenchange", this.onFullscreenChange);
    this.overlay.remove();
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => undefined);
    }
    this.onExit({ timings: this.timings, total: (performance.now() - this.startedAt) / 1000 });
  }
}

/* ------------------------------------------------------------------ 动画工具 */

function easeInOut(value: number): number {
  return value < 0.5 ? 2 * value * value : 1 - Math.pow(-2 * value + 2, 2) / 2;
}

function drawTransition(
  ctx: CanvasRenderingContext2D,
  prev: HTMLCanvasElement,
  next: HTMLCanvasElement,
  transition: TransitionId,
  progress: number,
  width: number,
  height: number
): void {
  switch (transition) {
    case "fade": {
      ctx.drawImage(prev, 0, 0);
      ctx.globalAlpha = progress;
      ctx.drawImage(next, 0, 0);
      ctx.globalAlpha = 1;
      return;
    }
    case "push": {
      ctx.drawImage(prev, -progress * width, 0);
      ctx.drawImage(next, (1 - progress) * width, 0);
      return;
    }
    case "wipe": {
      ctx.drawImage(prev, 0, 0);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width * progress, height);
      ctx.clip();
      ctx.drawImage(next, 0, 0);
      ctx.restore();
      return;
    }
    case "split": {
      ctx.drawImage(prev, 0, 0);
      const band = width * progress;
      ctx.save();
      ctx.beginPath();
      ctx.rect((width - band) / 2, 0, band, height);
      ctx.clip();
      ctx.drawImage(next, 0, 0);
      ctx.restore();
      return;
    }
    case "cover": {
      ctx.drawImage(prev, 0, 0);
      ctx.drawImage(next, (1 - progress) * width, 0);
      return;
    }
    case "zoom": {
      ctx.drawImage(prev, 0, 0);
      ctx.save();
      ctx.globalAlpha = progress;
      const scale = 0.9 + 0.1 * progress;
      ctx.translate(width / 2, height / 2);
      ctx.scale(scale, scale);
      ctx.drawImage(next, -width / 2, -height / 2);
      ctx.restore();
      return;
    }
    case "morph":
    default: {
      ctx.save();
      ctx.globalAlpha = 1 - progress;
      const scaleOut = 1 + 0.04 * progress;
      ctx.translate(width / 2, height / 2);
      ctx.scale(scaleOut, scaleOut);
      ctx.drawImage(prev, -width / 2, -height / 2);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = progress;
      const scaleIn = 1.04 - 0.04 * progress;
      ctx.translate(width / 2, height / 2);
      ctx.scale(scaleIn, scaleIn);
      ctx.drawImage(next, -width / 2, -height / 2);
      ctx.restore();
      return;
    }
  }
}

function formatClock(milliseconds: number): string {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
