import { beforeEach, describe, expect, it, vi } from "vitest";
import { TrackTimeline, formatTimecode, type TrackTimelineTrack } from "@gausszhou/litegui-components";

function tracks(): TrackTimelineTrack[] {
  return [
    {
      id: "v1",
      label: "V1",
      clips: [
        { id: "c1", trackId: "v1", start: 2, duration: 4, label: "Intro" },
        { id: "c2", trackId: "v1", start: 8, duration: 3, label: "Scene" }
      ]
    },
    { id: "a1", label: "A1", kind: "audio", clips: [{ id: "c3", trackId: "a1", start: 0, duration: 6, kind: "audio" }] },
    { id: "l1", label: "L1", locked: true, clips: [{ id: "c4", trackId: "l1", start: 1, duration: 2 }] }
  ];
}

function make(overrides: Record<string, unknown> = {}) {
  const timeline = new TrackTimeline({ tracks: tracks(), duration: 20, zoom: 20, snap: 0.5, ...overrides });
  document.body.append(timeline.root);
  return timeline;
}

function clipEl(id: string): HTMLElement {
  return document.querySelector<HTMLElement>(`.lg-track-timeline__clip[data-clip-id="${id}"]`)!;
}

function rulerClick(time: number): void {
  const ruler = document.querySelector<HTMLElement>(".lg-track-timeline__ruler")!;
  ruler.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 22, right: 400, bottom: 22, x: 0, y: 0, toJSON: () => ({}) });
  ruler.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, clientX: time * 20, button: 0 }));
}

describe("TrackTimeline", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("renders ruler, tracks, lanes and clips", () => {
    const timeline = make();
    expect(document.querySelectorAll(".lg-track-timeline__track")).toHaveLength(3);
    expect(document.querySelectorAll(".lg-track-timeline__clip")).toHaveLength(4);
    expect(document.querySelectorAll(".lg-track-timeline__tick.is-major").length).toBeGreaterThan(0);
    expect(timeline.duration).toBe(20);
    timeline.destroy();
  });

  it("positions clips and the lane from time × zoom", () => {
    const timeline = make();
    expect(clipEl("c1").style.left).toBe("40px");
    expect(clipEl("c1").style.width).toBe("80px");
    expect(document.querySelector<HTMLElement>(".lg-track-timeline__track")!.style.height).toBe("34px");
    timeline.destroy();
  });

  it("sets time from ruler clicks with snapping and clamps to the duration", () => {
    const onTimeChange = vi.fn();
    const timeline = make({ onTimeChange });
    rulerClick(2.3);
    expect(timeline.time).toBe(2.5);
    expect(onTimeChange).toHaveBeenCalledWith(2.5, timeline);

    rulerClick(999);
    expect(timeline.time).toBe(20);
    timeline.destroy();
  });

  it("moves the playhead with the time", () => {
    const timeline = make();
    timeline.setTime(5);
    const head = document.querySelector<HTMLElement>(".lg-track-timeline__playhead")!;
    expect(head.style.left).toBe("232px"); // headerWidth 132 + 5s × 20px
    expect(head.getAttribute("aria-valuenow")).toBe("5.000");
    timeline.destroy();
  });

  it("selects a clip on pointerdown and emits select", () => {
    const onSelect = vi.fn();
    const timeline = make({ onSelect });
    clipEl("c2").dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, clientX: 200, button: 0 }));

    expect(timeline.selectedClip?.id).toBe("c2");
    expect(clipEl("c2").classList.contains("is-selected")).toBe(true);
    expect(onSelect).toHaveBeenCalledTimes(1);

    timeline.select(null);
    expect(clipEl("c2").classList.contains("is-selected")).toBe(false);
    timeline.destroy();
  });

  it("interactive: false 只渲染，指针与键盘交互交给应用", () => {
    const onSelect = vi.fn();
    const timeline = make({ interactive: false, onSelect });

    expect(clipEl("c1").classList.contains("is-draggable")).toBe(false);
    expect(clipEl("c1").querySelector(".lg-track-timeline__handle")).toBeNull();
    clipEl("c1").dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, clientX: 100, button: 0 }));
    expect(timeline.selectedClip).toBeNull();
    expect(onSelect).not.toHaveBeenCalled();

    rulerClick(5);
    expect(timeline.time).toBe(0);

    timeline.root.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    expect(timeline.isPlaying).toBe(false);

    // 程序化 API 仍然可用
    timeline.select("c1");
    expect(timeline.selectedClip?.id).toBe("c1");
    expect(clipEl("c1").classList.contains("is-selected")).toBe(true);
    timeline.destroy();
  });

  it("drags a clip to a snapped start and emits clipmove", () => {
    const onClipMove = vi.fn();
    const timeline = make({ onClipMove });
    const element = clipEl("c1");

    element.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, clientX: 100, button: 0 }));
    document.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, clientX: 130 }));
    document.dispatchEvent(new MouseEvent("pointerup", { bubbles: true, clientX: 130 }));

    // 30px / 20px-per-second = 1.5s，从 2s 挪到 3.5s
    expect(timeline.getClip("c1")!.start).toBe(3.5);
    expect(onClipMove).toHaveBeenCalledTimes(1);
    expect(onClipMove.mock.calls[0][0].previous).toEqual({ start: 2, duration: 4 });
    timeline.destroy();
  });

  it("resizes a clip from both handles with a minimum duration", () => {
    const onClipResize = vi.fn();
    const timeline = make({ onClipResize });
    const element = clipEl("c1");

    element.querySelector<HTMLElement>(".lg-track-timeline__handle--end")!.dispatchEvent(
      new MouseEvent("pointerdown", { bubbles: true, clientX: 120, button: 0 })
    );
    document.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, clientX: 160 }));
    document.dispatchEvent(new MouseEvent("pointerup", { bubbles: true, clientX: 160 }));

    expect(timeline.getClip("c1")!.duration).toBe(6); // 4s + 2s
    expect(onClipResize).toHaveBeenCalledTimes(1);

    element.querySelector<HTMLElement>(".lg-track-timeline__handle--start")!.dispatchEvent(
      new MouseEvent("pointerdown", { bubbles: true, clientX: 40, button: 0 })
    );
    document.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, clientX: 120 }));
    document.dispatchEvent(new MouseEvent("pointerup", { bubbles: true, clientX: 120 }));

    // 起点被拖到 6s，终点仍在 8s
    expect(timeline.getClip("c1")!.start).toBe(6);
    expect(timeline.getClip("c1")!.duration).toBe(2);
    timeline.destroy();
  });

  it("keeps locked tracks and clips from dragging", () => {
    const timeline = make();
    const locked = clipEl("c4");
    expect(locked.classList.contains("is-draggable")).toBe(false);
    locked.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, clientX: 100, button: 0 }));
    expect(document.querySelector(".lg-track-timeline__clip.is-selected")?.getAttribute("data-clip-id")).toBe("c4");
    timeline.destroy();
  });

  it("zooms, emits zoomchange and rescales geometry", () => {
    const onZoomChange = vi.fn();
    const timeline = make({ onZoomChange });
    timeline.setZoom(40);

    expect(timeline.zoom).toBe(40);
    expect(clipEl("c1").style.width).toBe("160px");
    expect(onZoomChange).toHaveBeenCalledWith(40, timeline);

    timeline.zoomBy(0.5);
    expect(timeline.zoom).toBe(20);
    timeline.destroy();
  });

  it("clamps zoom to the configured bounds", () => {
    const timeline = make({ minZoom: 10, maxZoom: 30 });
    timeline.setZoom(100);
    expect(timeline.zoom).toBe(30);
    timeline.setZoom(1);
    expect(timeline.zoom).toBe(10);
    timeline.destroy();
  });

  it("adds, updates and removes clips", () => {
    const timeline = make();
    timeline.addClip({ id: "c5", trackId: "a1", start: 12, duration: 2, label: "New" });
    expect(clipEl("c5")).toBeTruthy();

    timeline.updateClip("c5", { start: 4 });
    expect(timeline.getClip("c5")!.start).toBe(4);
    expect(clipEl("c5").style.left).toBe("80px");

    timeline.removeClip("c5");
    expect(document.querySelector('[data-clip-id="c5"]')).toBeNull();
    expect(timeline.getClip("c5")).toBeUndefined();
    timeline.destroy();
  });

  it("extends the duration when a clip is added past the end", () => {
    const timeline = make({ duration: 20 });
    timeline.addClip({ id: "c6", trackId: "v1", start: 30, duration: 5 });
    expect(timeline.duration).toBe(35);
    timeline.destroy();
  });

  it("plays, advances frames and pauses", () => {
    const onPlayChange = vi.fn();
    const timeline = make({
      tracks: [{ id: "t", clips: [{ id: "c", trackId: "t", start: 0, duration: 1 }] }],
      duration: 2,
      snap: false,
      onPlayChange
    });
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation(callback => {
      frames.push(callback);
      return 1;
    });

    timeline.play(0);
    expect(timeline.isPlaying).toBe(true);
    expect(onPlayChange).toHaveBeenCalledWith(true, timeline);
    expect(timeline.root.dataset.playing).toBe("true");

    const startedAt = performance.now();
    frames.shift()?.(startedAt + 500);
    expect(timeline.time).toBeCloseTo(0.5, 2);

    timeline.pause();
    expect(timeline.isPlaying).toBe(false);
    expect(onPlayChange).toHaveBeenLastCalledWith(false, timeline);
    expect(timeline.root.dataset.playing).toBe("false");
    vi.restoreAllMocks();
    timeline.destroy();
  });

  it("stops at the end of the duration", () => {
    const timeline = make({
      tracks: [{ id: "t", clips: [{ id: "c", trackId: "t", start: 0, duration: 1 }] }],
      duration: 1,
      snap: false
    });
    const callbacks: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation(callback => {
      callbacks.push(callback);
      return 1;
    });
    timeline.play(0);
    callbacks.shift()?.(performance.now() + 5000);
    expect(timeline.time).toBe(1);
    expect(timeline.isPlaying).toBe(false);
    vi.restoreAllMocks();
    timeline.destroy();
  });

  it("nudges and toggles with the keyboard", () => {
    const timeline = make();
    timeline.root.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(timeline.time).toBe(0.5);
    timeline.root.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", shiftKey: true, bubbles: true }));
    expect(timeline.time).toBe(1.5);
    timeline.root.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
    expect(timeline.time).toBe(0);
    timeline.root.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
    expect(timeline.time).toBe(20);
    timeline.destroy();
  });

  it("renders custom clip and track header content", () => {
    const timeline = new TrackTimeline({
      tracks: tracks(),
      renderClip: (clip, host) => {
        host.textContent = `clipped:${clip.id}`;
        host.dataset.custom = "1";
      },
      renderTrackHeader: (track, host) => {
        host.textContent = "·";
        host.dataset.track = track.id;
      }
    });
    document.body.append(timeline.root);

    expect(clipEl("c1").querySelector<HTMLElement>(".lg-track-timeline__clip-body")!.dataset.custom).toBe("1");
    expect(clipEl("c1").textContent).toBe("clipped:c1");
    expect(document.querySelector('[data-track="v1"]')).not.toBeNull();
    timeline.destroy();
  });

  it("reports lane clicks with the track and snapped time", () => {
    const onTrackClick = vi.fn();
    const timeline = make({ onTrackClick });
    const lane = document.querySelector<HTMLElement>('.lg-track-timeline__lane[data-track-id="a1"]')!;
    lane.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 34, right: 400, bottom: 34, x: 0, y: 0, toJSON: () => ({}) });
    lane.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, clientX: 13 * 20, button: 0 }));

    expect(onTrackClick).toHaveBeenCalledTimes(1);
    expect(onTrackClick.mock.calls[0][0].id).toBe("a1");
    expect(onTrackClick.mock.calls[0][1]).toBe(13);
    timeline.destroy();
  });

  it("hides the header column and the ruler when asked", () => {
    const timeline = new TrackTimeline({ tracks: tracks(), headerWidth: 0, showRuler: false });
    document.body.append(timeline.root);
    expect(document.querySelector(".lg-track-timeline__track-head")).toBeNull();
    expect(document.querySelector<HTMLElement>(".lg-track-timeline__ruler-row")!.style.display).toBe("none");
    timeline.destroy();
  });

  it("setTracks replaces the model and clears selection", () => {
    const timeline = make();
    timeline.select("c1");
    timeline.setTracks([{ id: "only", label: "Only", clips: [] }]);

    expect(document.querySelectorAll(".lg-track-timeline__track")).toHaveLength(1);
    expect(timeline.selectedClip).toBeNull();
    timeline.destroy();
  });

  it("cleans up DOM and listeners on destroy", () => {
    const timeline = make();
    timeline.play();
    timeline.destroy();
    expect(document.body.contains(timeline.root)).toBe(false);
    expect(timeline.isPlaying).toBe(false);
  });

  it("snaps to extra snap points within the pixel tolerance", () => {
    const timeline = new TrackTimeline({
      tracks: tracks(),
      duration: 20,
      zoom: 20,
      snap: 0.5,
      snapPoints: [3.2, 7.7]
    });
    document.body.append(timeline.root);
    // 2.5s 附近的 3.2s 吸附点：像素容差 6px = 0.3s
    expect(timeline.setTime(3.45).time).toBe(3.2);
    expect(timeline.setTime(9.9).time).toBe(10); // 落到网格
    timeline.destroy();
  });

  it("accepts a snap point provider", () => {
    let points = [1];
    const timeline = new TrackTimeline({ tracks: [], duration: 10, zoom: 20, snap: false, snapPoints: () => points });
    document.body.append(timeline.root);
    expect(timeline.setTime(1.1).time).toBe(1);
    points = [2];
    expect(timeline.setTime(2.1).time).toBe(2);
    timeline.destroy();
  });

  it("maps client coordinates through timeFromClientX", () => {
    const timeline = make();
    const ruler = document.querySelector<HTMLElement>(".lg-track-timeline__ruler")!;
    ruler.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 22, right: 400, bottom: 22, x: 0, y: 0, toJSON: () => ({}) });
    expect(timeline.timeFromClientX(100)).toBe(5);
    expect(timeline.timeFromClientX(-50)).toBe(0);
    expect(timeline.timeFromClientX(9999)).toBe(20);
    timeline.destroy();
  });

  it("renders ruler extras and re-renders them on zoom", () => {
    let renders = 0;
    const timeline = make({
      renderRulerExtra: (host: HTMLElement, instance: TrackTimeline) => {
        renders += 1;
        const flag = document.createElement("span");
        flag.dataset.marker = "1";
        flag.style.left = `${instance.time * instance.zoom}px`;
        host.append(flag);
      }
    });
    expect(document.querySelector(".lg-track-timeline__ruler-extra [data-marker]")).not.toBeNull();
    const before = renders;
    timeline.setZoom(40);
    expect(renders).toBeGreaterThan(before);
    timeline.destroy();
  });

  it("formats timecode from seconds and fps", () => {
    expect(formatTimecode(0, 24)).toBe("00:00:00:00");
    expect(formatTimecode(1.5, 24)).toBe("00:00:01:12");
    expect(formatTimecode(3661.25, 25)).toBe("01:01:01:06");
  });
});
