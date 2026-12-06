import { defineComponent, h, onBeforeUnmount, onMounted, ref, watch, type PropType } from "vue";
import { NodeGraph } from "@gausszhou/litegui-components/node-graph";
import type {
  NodeGraphContextMenuPayload,
  NodeGraphLink,
  NodeGraphNode,
  NodeGraphOptions
} from "@gausszhou/litegui-components/node-graph";

/**
 * `<LiteGuiNodeGraph :nodes="nodes" :links="links" @change="..." @select="..." />`
 *
 * - `update:nodes` / `update:links` 在拖拽 / 连线 / 删除后回写，可配合 `v-model:nodes`、`v-model:links`
 * - `change` → `{ nodes, links }`；`select` → `{ id }`；`contextmenu` → `{ node, clientX, clientY, worldX, worldY }`
 */
export const LiteGuiNodeGraph = defineComponent({
  name: "LiteGuiNodeGraph",
  props: {
    nodes: { type: Array as () => NodeGraphNode[], default: () => [] },
    links: { type: Array as () => NodeGraphLink[], default: () => [] },
    readOnly: { type: Boolean, default: false },
    zoom: { type: Number, default: 1 },
    grid: { type: String as () => "dots" | "lines" | "none", default: "dots" },
    hint: { type: String as () => string | null, default: undefined },
    height: { type: String, default: "320px" },
    renderBody: { type: Function as PropType<NodeGraphOptions["renderBody"]>, default: undefined },
    id: { type: String, default: undefined },
    className: { type: String, default: undefined }
  },
  emits: ["update:nodes", "update:links", "change", "select", "contextmenu"],
  setup(props, { emit, expose }) {
    const host = ref<HTMLDivElement | null>(null);
    let instance: NodeGraph | null = null;

    const create = () => {
      if (!host.value) return;
      instance = new NodeGraph({
        id: props.id,
        className: props.className,
        nodes: props.nodes,
        links: props.links,
        readOnly: props.readOnly,
        zoom: props.zoom,
        grid: props.grid,
        hint: props.hint,
        renderBody: props.renderBody,
        onChange: graph => {
          emit("update:nodes", graph.nodes);
          emit("update:links", graph.links);
          emit("change", graph);
        },
        onSelect: id => emit("select", { id }),
        onContextMenu: (payload: NodeGraphContextMenuPayload) => emit("contextmenu", payload)
      });
      instance.root.style.height = props.height;
      host.value.replaceChildren(instance.root);
    };

    onMounted(create);

    watch(
      () => props.nodes,
      nodes => instance?.setGraph(nodes, instance.getLinks()),
      { deep: true }
    );
    watch(
      () => props.links,
      links => instance?.setGraph(instance.getNodes(), links),
      { deep: true }
    );
    watch(
      () => [props.readOnly, props.zoom, props.grid, props.hint, props.renderBody],
      () => {
        instance?.destroy();
        instance = null;
        host.value?.replaceChildren();
        create();
      }
    );
    watch(
      () => props.height,
      height => {
        if (instance) instance.root.style.height = height;
      }
    );

    onBeforeUnmount(() => {
      instance?.destroy();
      instance = null;
    });

    expose({
      getInstance: () => instance,
      fitView: () => instance?.fitView()
    });

    return () => h("div", { ref: host, class: "lg-vue-node-graph", style: { height: props.height } });
  }
});
