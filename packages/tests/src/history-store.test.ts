import { describe, expect, it } from "vitest";
import { HistoryStore } from "@gausszhou/litegui-core";

interface Doc {
  value: number;
}

function create() {
  const doc: Doc = { value: 0 };
  const history = new HistoryStore<Doc>({
    snapshot: () => ({ ...doc }),
    restore: snapshot => {
      doc.value = snapshot.value;
    },
    limit: 4,
    equals: (a, b) => a.value === b.value
  });
  return { doc, history };
}

describe("HistoryStore", () => {
  it("records a baseline and supports undo/redo", () => {
    const { doc, history } = create();
    history.reset("初始");
    expect(history.canUndo).toBe(false);
    expect(history.canRedo).toBe(false);

    doc.value = 1;
    expect(history.push("改 1")).toBe(true);
    doc.value = 2;
    history.push("改 2");

    expect(history.canUndo).toBe(true);
    expect(history.undo()).toBe(true);
    expect(doc.value).toBe(1);
    expect(history.undo()).toBe(true);
    expect(doc.value).toBe(0);
    expect(history.undo()).toBe(false);

    expect(history.redo()).toBe(true);
    expect(doc.value).toBe(1);
    expect(history.redo()).toBe(true);
    expect(doc.value).toBe(2);
    expect(history.redo()).toBe(false);
  });

  it("skips pushes that do not change the snapshot", () => {
    const { doc, history } = create();
    history.reset();
    expect(history.push("noop")).toBe(false);

    doc.value = 1;
    history.push("one");
    expect(history.push("same")).toBe(false);
    expect(history.length).toBe(2);
  });

  it("truncates the redo branch when pushing in the middle", () => {
    const { doc, history } = create();
    history.reset();
    doc.value = 1;
    history.push("1");
    doc.value = 2;
    history.push("2");

    history.undo();
    expect(history.canRedo).toBe(true);
    doc.value = 9;
    history.push("9");

    expect(history.canRedo).toBe(false);
    expect(history.entries().map(entry => entry.label)).toEqual(["初始状态", "1", "9"]);
  });

  it("enforces the limit by dropping the oldest snapshots", () => {
    const { doc, history } = create();
    history.reset();
    for (let i = 1; i <= 6; i++) {
      doc.value = i;
      history.push(`v${i}`);
    }
    expect(history.length).toBe(4);
    expect(history.entries().map(entry => entry.label)).toEqual(["v3", "v4", "v5", "v6"]);
    expect(history.canUndo).toBe(true);
  });

  it("replaceTop updates the current snapshot without growing history", () => {
    const { doc, history } = create();
    history.reset();
    doc.value = 1;
    history.push("drag");

    doc.value = 5;
    history.replaceTop("drag end");
    expect(history.length).toBe(2);
    expect(history.label).toBe("drag end");

    history.undo();
    expect(doc.value).toBe(0);
    history.redo();
    expect(doc.value).toBe(5);
  });

  it("jumps to a specific snapshot and validates the index", () => {
    const { doc, history } = create();
    history.reset();
    doc.value = 1;
    history.push("1");
    doc.value = 2;
    history.push("2");

    expect(history.jump(1)).toBe(true);
    expect(doc.value).toBe(1);
    expect(history.jump(1)).toBe(false);
    expect(history.jump(99)).toBe(false);
    expect(history.index).toBe(1);
  });

  it("clears history without touching the document", () => {
    const { doc, history } = create();
    history.reset();
    doc.value = 3;
    history.push("3");
    history.clear();

    expect(doc.value).toBe(3);
    expect(history.length).toBe(0);
    expect(history.canUndo).toBe(false);
    expect(history.canRedo).toBe(false);
  });

  it("supports custom equality functions", () => {
    const doc: Doc = { value: 0 };
    const history = new HistoryStore<Doc>({
      snapshot: () => ({ ...doc }),
      restore: snapshot => {
        doc.value = snapshot.value;
      },
      equals: (a, b) => a.value === b.value
    });
    history.reset();
    expect(history.push("noop")).toBe(false);
    doc.value = 2;
    expect(history.push("two")).toBe(true);
  });

  it("requires snapshot and restore", () => {
    expect(() => new HistoryStore({} as never)).toThrow(/snapshot/);
  });
});