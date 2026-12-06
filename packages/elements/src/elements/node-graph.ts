import { NodeGraph } from "@gausszhou/litegui-components/node-graph";
import type { NodeGraphLink, NodeGraphNode, NodeGraphOptions } from "@gausszhou/litegui-components/node-graph";
import { LiteGuiElement } from "../base";

/**
 * `<lg-node-graph height="320px">`
 *
 * 节点与连线用 JS 属性传入（schema 无法用 attribute 表达）：
 *
 * ```ts
 * const graph = document.querySelector("lg-node-graph");
 * graph.nodes = [{ id: "a", title: "Source", x: 0, y: 0, outputs: [{ id: "out", name: "Out" }] }];
 * graph.links = [];
 * ```
 *
 * - 图变化：`litegui-change` → `{ nodes, links }`
 * - 选中：`litegui-select` → `{ id }`
 * - 右键：`litegui-contextmenu` → `{ node, clientX, clientY, worldX, worldY }`
 */
export class LiteGuiNodeGraphElement extends LiteGuiElement {
  static observedAttributes = ["readonly", "height", "grid", "hint"];
  static hostStyles = ":host { display: block; min-width: 0; }";

  #graph: NodeGraph | null = null;
  #nodes: NodeGraphNode[] = [];
  #links: NodeGraphLink[] = [];

  /** 自定义节点正文；在挂载前赋值，挂载后再改会重建画布。 */
  renderBody?: NodeGraphOptions["renderBody"];

  protected render() {
    const graph = new NodeGraph({
      nodes: this.#nodes,
      links: this.#links,
      readOnly: this.hasAttribute("readonly"),
      grid: this.gridMode(),
      hint: this.hasAttribute("hint") ? this.stringAttr("hint") : undefined,
      renderBody: this.renderBody,
      onChange: (value) => {
        this.#nodes = value.nodes;
        this.#links = value.links;
        this.emit("litegui-change", value);
      },
      onSelect: id => this.emit("litegui-select", { id }),
      onContextMenu: payload => this.emit("litegui-contextmenu", payload)
    });
    graph.root.style.height = this.stringAttr("height", "320px");
    this.#graph = graph;
    this.setComponent(graph);
  }

  protected onAttributeChanged(name: string) {
    if (!this.#graph) return;
    if (name === "height") {
      this.#graph.root.style.height = this.stringAttr("height", "320px");
      return;
    }
    if (name === "readonly" || name === "grid" || name === "hint") this.rebuild();
  }

  private gridMode(): "dots" | "lines" | "none" {
    const raw = this.stringAttr("grid", "dots");
    return raw === "lines" || raw === "none" ? raw : "dots";
  }

  private rebuild() {
    this.#graph?.destroy();
    this.#graph = null;
    this.mountPoint.replaceChildren();
    this.render();
  }

  /** 节点与连线；赋值走 `setGraph`，不派发 change。 */
  get nodes(): NodeGraphNode[] {
    return this.#graph?.getNodes() ?? this.#nodes;
  }
  set nodes(value: NodeGraphNode[]) {
    this.#nodes = value ?? [];
    this.#graph?.setGraph(this.#nodes, this.#links);
  }

  get links(): NodeGraphLink[] {
    return this.#graph?.getLinks() ?? this.#links;
  }
  set links(value: NodeGraphLink[]) {
    this.#links = value ?? [];
    this.#graph?.setGraph(this.#nodes, this.#links);
  }

  /** 直接拿到 NodeGraph 实例（逃生口）。 */
  get graph(): NodeGraph | null {
    return this.#graph;
  }

  fitView(): void {
    this.#graph?.fitView();
  }

  select(id: string | null): void {
    this.#graph?.select(id);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "lg-node-graph": LiteGuiNodeGraphElement;
  }
}
