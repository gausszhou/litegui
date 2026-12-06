import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  NodeGraph,
  screenToWorld,
  worldToScreen,
  zoomAtPoint,
  type NodeGraphLink,
  type NodeGraphNode
} from "@gausszhou/litegui-components";

function nodes(): NodeGraphNode[] {
  return [
    { id: "source", title: "Image", x: 40, y: 60, color: "#5b7d5b", outputs: [{ id: "image", name: "Image" }] },
    {
      id: "blur",
      title: "Blur",
      x: 300,
      y: 120,
      inputs: [{ id: "in", name: "Image" }],
      outputs: [{ id: "out", name: "Image" }]
    },
    { id: "out", title: "Output", x: 560, y: 200, inputs: [{ id: "in", name: "Result" }] }
  ];
}

function links(): NodeGraphLink[] {
  return [
    { from: "source", fromPort: "image", to: "blur", toPort: "in" },
    { from: "blur", fromPort: "out", to: "out", toPort: "in" }
  ];
}

function make(overrides: Record<string, unknown> = {}) {
  const graph = new NodeGraph({ nodes: nodes(), links: links(), ...overrides });
  document.body.append(graph.root);
  return graph;
}

function nodeEl(id: string): HTMLElement {
  return document.querySelector<HTMLElement>(`.lg-node-graph__node[data-node-id="${id}"]`)!;
}

function linkPaths(): SVGPathElement[] {
  return Array.from(document.querySelectorAll<SVGPathElement>(".lg-node-graph__link:not(.lg-node-graph__link--temp)"));
}

describe("NodeGraph 坐标换算", () => {
  it("屏幕与世界坐标互为逆运算", () => {
    const pan = { x: 120, y: -40 };
    const zoom = 1.75;
    const world = { x: 33, y: 91 };
    const screen = worldToScreen(world, pan, zoom);
    expect(screen).toEqual({ x: 33 * 1.75 + 120, y: 91 * 1.75 - 40 });
    expect(screenToWorld(screen, pan, zoom)).toEqual(world);
  });

  it("以锚点缩放时锚点下的世界坐标不变", () => {
    const view = { pan: { x: 20, y: 10 }, zoom: 1 };
    const anchor = { x: 200, y: 150 };
    const before = screenToWorld(anchor, view.pan, view.zoom);
    const next = zoomAtPoint(view, 2, anchor);
    expect(screenToWorld(anchor, next.pan, next.zoom)).toEqual(before);
    expect(next.zoom).toBe(2);
  });
});

describe("NodeGraph", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("支持自定义提示文案，传 null 时隐藏", () => {
    const graph = make({ hint: "Drag nodes · Drag a port to connect" });
    expect(graph.root.querySelector(".lg-node-graph__hint")?.textContent).toBe("Drag nodes · Drag a port to connect");

    const hidden = make({ hint: null });
    expect(hidden.root.querySelector<HTMLElement>(".lg-node-graph__hint")?.hidden).toBe(true);
  });

  it("渲染网格、节点、端口与连线", () => {
    const graph = make();
    expect(graph.root.querySelector(".lg-node-graph__grid")).toBeTruthy();
    expect(document.querySelectorAll(".lg-node-graph__node")).toHaveLength(3);
    expect(nodeEl("blur").querySelectorAll(".lg-node-graph__port")).toHaveLength(2);
    // 两个合法连线各自一条 path
    expect(linkPaths()).toHaveLength(2);
    // 已连接端口有状态标记
    expect(nodeEl("source").querySelector("[data-port='image']")!.classList.contains("lg-node-graph__port--linked")).toBe(true);
  });

  it("非法连线被拒绝，重复连线不再新增", () => {
    const graph = make();
    const onConnect = vi.fn();
    graph.on("connect", onConnect);

    // 端口不存在
    graph.addLink({ from: "source", fromPort: "missing", to: "blur", toPort: "in" }, true);
    // from 节点没有输出端口
    graph.addLink({ from: "out", fromPort: "in", to: "blur", toPort: "in" }, true);
    expect(graph.getLinks()).toHaveLength(2);

    // 重复
    graph.addLink({ from: "source", fromPort: "image", to: "blur", toPort: "in" }, true);
    expect(graph.getLinks()).toHaveLength(2);
    expect(onConnect).toHaveBeenCalledWith({ link: expect.objectContaining({ from: "source" }), accepted: false });
  });

  it("新增合法连线时通知调用方并重绘", () => {
    const graph = make({ links: [] });
    const onConnect = vi.fn();
    graph.on("connect", onConnect);
    graph.addLink({ from: "source", fromPort: "image", to: "blur", toPort: "in" }, true);
    expect(onConnect).toHaveBeenCalledWith({ link: expect.objectContaining({ from: "source" }), accepted: true });
    expect(linkPaths()).toHaveLength(1);
  });

  it("删除节点会一并清理它的连线", () => {
    const graph = make();
    const onChange = vi.fn();
    graph.on("change", onChange);
    graph.removeNode("blur");
    expect(graph.getNodes().map((node) => node.id)).toEqual(["source", "out"]);
    expect(graph.getLinks()).toHaveLength(0);
    expect(linkPaths()).toHaveLength(0);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("updateNode 改标题与坐标后重绘", () => {
    const graph = make();
    graph.updateNode("blur", { title: "Gaussian Blur", x: 400 });
    expect(nodeEl("blur").querySelector(".lg-node-graph__node-title")!.textContent).toBe("Gaussian Blur");
    expect(nodeEl("blur").style.left).toBe("400px");
  });

  it("选中会派发 select 并更新 class", () => {
    const graph = make();
    const onSelect = vi.fn();
    graph.on("select", onSelect);
    graph.select("blur");
    expect(nodeEl("blur").classList.contains("lg-node-graph__node--selected")).toBe(true);
    graph.select(null);
    expect(onSelect).toHaveBeenLastCalledWith(null);
    expect(document.querySelector(".lg-node-graph__node--selected")).toBeNull();
  });

  it("onChange / onSelect 选项与事件同时触发", () => {
    const onChange = vi.fn();
    const onSelect = vi.fn();
    const graph = make({ onChange, onSelect });
    graph.select("blur");
    expect(onSelect).toHaveBeenCalledWith("blur");
    graph.removeNode("blur");
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0].nodes).toHaveLength(2);
  });

  it("缩放被限制在 minZoom / maxZoom 之间", () => {
    const graph = make({ zoom: 1, minZoom: 0.5, maxZoom: 2 });
    graph.zoomTo(10);
    expect(graph.getZoom()).toBe(2);
    graph.zoomTo(0.01);
    expect(graph.getZoom()).toBe(0.5);
    graph.zoomIn();
    expect(graph.getZoom()).toBeCloseTo(0.6, 5);
  });

  it("setView 会同步 stage 变换与网格尺寸", () => {
    const graph = make();
    graph.setView({ pan: { x: 30, y: 40 }, zoom: 2 });
    expect(graph.stage.style.transform).toBe("translate(30px, 40px) scale(2)");
    expect(graph.grid.style.backgroundSize).toBe("48px 48px");
    expect(graph.grid.style.backgroundPosition).toBe("30px 40px");
    expect(graph.getView()).toEqual({ pan: { x: 30, y: 40 }, zoom: 2 });
  });

  it("fitView 把全部节点放进视野", () => {
    const graph = make();
    graph.root.getBoundingClientRect = () => ({
      left: 0, top: 0, width: 800, height: 500, right: 800, bottom: 500, x: 0, y: 0, toJSON: () => ({})
    });
    graph.fitView();
    const { zoom, pan } = graph.getView();
    // 最左节点在视野内、最右节点也在视野内
    const left = 40 * zoom + pan.x;
    const right = (560 + 220) * zoom + pan.x;
    expect(left).toBeGreaterThanOrEqual(0);
    expect(right).toBeLessThanOrEqual(800);
    expect(zoom).toBeGreaterThan(0);
  });

  it("centerOn 让节点居中", () => {
    const graph = make();
    graph.root.getBoundingClientRect = () => ({
      left: 0, top: 0, width: 800, height: 500, right: 800, bottom: 500, x: 0, y: 0, toJSON: () => ({})
    });
    graph.setView({ zoom: 1 });
    graph.centerOn("blur");
    const { pan } = graph.getView();
    // jsdom 没有布局：宽用默认 220、高用 120
    expect(pan.x + 300 + 110).toBeCloseTo(400, 0);
    expect(pan.y + 120 + 60).toBeCloseTo(250, 0);
  });

  it("search 按标题与端口名做大小写不敏感匹配", () => {
    const graph = make();
    expect(graph.search("blur").map((node) => node.id)).toEqual(["blur"]);
    // 端口名也参与匹配：blur 的输入/输出端口都叫 Image
    expect(graph.search("IMAGE").map((node) => node.id)).toEqual(["source", "blur"]);
    expect(graph.search("  ")).toEqual([]);
  });

  it("highlight 只高亮命中节点并进入过滤态", () => {
    const graph = make();
    graph.highlight(["blur"]);
    expect(graph.root.classList.contains("lg-node-graph--filtered")).toBe(true);
    expect(nodeEl("blur").classList.contains("lg-node-graph__node--match")).toBe(true);
    expect(nodeEl("source").classList.contains("lg-node-graph__node--match")).toBe(false);
    graph.highlight(null);
    expect(graph.root.classList.contains("lg-node-graph--filtered")).toBe(false);
    expect(document.querySelectorAll(".lg-node-graph__node--match")).toHaveLength(0);
  });

  it("renderBody 命中自定义正文，端口列仍在", () => {
    const graph = make({
      renderBody: (node: NodeGraphNode, body: HTMLElement) => {
        const chip = document.createElement("span");
        chip.className = "custom-body";
        chip.textContent = `${node.title} body`;
        body.appendChild(chip);
      }
    });
    expect(nodeEl("blur").querySelector(".custom-body")!.textContent).toBe("Blur body");
    expect(nodeEl("blur").querySelector(".lg-node-graph__ports")).toBeTruthy();
    expect(graph.getNodes()).toHaveLength(3);
  });

  it("右键菜单带上节点与两种坐标", () => {
    const onContextMenu = vi.fn();
    const graph = make({ onContextMenu });
    graph.setView({ pan: { x: 50, y: 20 }, zoom: 2 });
    nodeEl("blur").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, clientX: 150, clientY: 120 }));
    expect(onContextMenu).toHaveBeenCalledTimes(1);
    const payload = onContextMenu.mock.calls[0][0];
    expect(payload.node.id).toBe("blur");
    expect(payload.clientX).toBe(150);
    expect(payload.worldX).toBeCloseTo((150 - 50) / 2, 5);

    // 空白处
    graph.root.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, clientX: 10, clientY: 10 }));
    expect(onContextMenu).toHaveBeenLastCalledWith(expect.objectContaining({ node: null }));
  });

  it("滚轮以指针为锚点缩放", () => {
    const graph = make();
    graph.root.getBoundingClientRect = () => ({
      left: 0, top: 0, width: 600, height: 400, right: 600, bottom: 400, x: 0, y: 0, toJSON: () => ({})
    });
    graph.setView({ pan: { x: 0, y: 0 }, zoom: 1 });
    const before = graph.getView();
    const anchor = { x: 300, y: 200 };
    const worldBefore = screenToWorld(anchor, before.pan, before.zoom);
    graph.root.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, clientX: 300, clientY: 200, deltaY: -100 }));
    const after = graph.getView();
    expect(after.zoom).toBeGreaterThan(1);
    expect(screenToWorld(anchor, after.pan, after.zoom).x).toBeCloseTo(worldBefore.x, 4);
  });

  it("只读模式不允许删除与连线", () => {
    const graph = make({ readOnly: true });
    graph.select("blur");
    graph.root.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true }));
    expect(graph.getNodes()).toHaveLength(3);

    const port = nodeEl("source").querySelector<HTMLElement>("[data-port='image']")!;
    port.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, button: 0, clientX: 10, clientY: 10 }));
    expect(document.querySelector(".lg-node-graph__link--temp")).toBeNull();
  });

  it("destroy 清理窗口监听与 DOM", () => {
    const graph = make();
    graph.destroy();
    expect(document.querySelector(".lg-node-graph")).toBeNull();
    // 销毁后调用不应抛错
    expect(() => graph.refresh()).not.toThrow();
  });
});
