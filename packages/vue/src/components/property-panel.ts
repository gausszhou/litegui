import { defineComponent, h, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { PropertyPanel } from "@gausszhou/litegui-components/property-panel";
import type { PropertySectionSchema } from "@gausszhou/litegui-components/property-panel";

/**
 * `<LiteGuiPropertyPanel :sections="sections" :values="values" @change="..." />`
 *
 * - `v-model:values` 双向绑定字段值（change 时回写）
 * - `change` → `{ key, value, live }`；`commit` → `{ key, value }`；`section-toggle` → `{ id, collapsed }`
 */
export const LiteGuiPropertyPanel = defineComponent({
  name: "LiteGuiPropertyPanel",
  props: {
    sections: { type: Array as () => PropertySectionSchema[], default: () => [] },
    values: { type: Object as () => Record<string, unknown>, default: () => ({}) },
    columns: { type: Number, default: 1 },
    showFilter: { type: Boolean, default: false },
    filterPlaceholder: { type: String, default: "Filter properties" },
    disabled: { type: Boolean, default: false },
    id: { type: String, default: undefined },
    className: { type: String, default: undefined }
  },
  emits: ["update:values", "change", "commit", "section-toggle"],
  setup(props, { emit, expose }) {
    const host = ref<HTMLDivElement | null>(null);
    let instance: PropertyPanel | null = null;

    const create = () => {
      if (!host.value) return;
      instance = new PropertyPanel({
        id: props.id,
        className: props.className,
        sections: props.sections,
        columns: props.columns,
        showFilter: props.showFilter,
        filterPlaceholder: props.filterPlaceholder,
        disabled: props.disabled,
        onChange: (key, value, meta) => {
          emit("update:values", instance?.getValues() ?? {});
          emit("change", { key, value, live: meta.live });
        },
        onCommit: (key, value) => emit("commit", { key, value }),
        onSectionToggle: (id, collapsed) => emit("section-toggle", { id, collapsed })
      });
      instance.setValues(props.values);
      host.value.replaceChildren(instance.root);
    };

    onMounted(create);

    watch(
      () => props.sections,
      sections => {
        if (!instance) return;
        const values = instance.getValues();
        instance.setSections(sections);
        instance.setValues(values);
      },
      { deep: true }
    );

    watch(
      () => props.values,
      values => instance?.setValues(values),
      { deep: true }
    );

    watch(
      () => [props.columns, props.showFilter, props.filterPlaceholder],
      () => {
        instance?.root.remove();
        instance = null;
        create();
      }
    );

    watch(
      () => props.disabled,
      disabled => instance?.setDisabled(disabled)
    );

    onBeforeUnmount(() => {
      instance?.root.remove();
      instance = null;
    });

    expose({ getInstance: () => instance });

    return () => h("div", { ref: host, class: "lg-vue-property-panel" });
  }
});
