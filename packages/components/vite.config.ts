import { resolve } from "node:path";
import { defineConfig } from "vite";

const entry = {
  index: resolve(__dirname, "src/index.ts"),
  area: resolve(__dirname, "src/entries/area.ts"),
  panel: resolve(__dirname, "src/entries/panel.ts"),
  split: resolve(__dirname, "src/entries/split.ts"),
  tabs: resolve(__dirname, "src/entries/tabs.ts"),
  dialog: resolve(__dirname, "src/entries/dialog.ts"),
  menu: resolve(__dirname, "src/entries/menu.ts"),
  button: resolve(__dirname, "src/entries/button.ts"),
  checkbox: resolve(__dirname, "src/entries/checkbox.ts"),
  slider: resolve(__dirname, "src/entries/slider.ts"),
  searchbox: resolve(__dirname, "src/entries/searchbox.ts"),
  list: resolve(__dirname, "src/entries/list.ts"),
  table: resolve(__dirname, "src/entries/table.ts"),
  console: resolve(__dirname, "src/entries/console.ts"),
  inspector: resolve(__dirname, "src/entries/inspector.ts"),
  tree: resolve(__dirname, "src/entries/tree.ts"),
  box: resolve(__dirname, "src/entries/box.ts"),
  container: resolve(__dirname, "src/entries/container.ts"),
  "complex-list": resolve(__dirname, "src/entries/complex-list.ts"),
  "context-menu": resolve(__dirname, "src/entries/context-menu.ts"),
  dragger: resolve(__dirname, "src/entries/dragger.ts"),
  "line-editor": resolve(__dirname, "src/entries/line-editor.ts"),
  "header-bar": resolve(__dirname, "src/entries/header-bar.ts"),
  "status-bar": resolve(__dirname, "src/entries/status-bar.ts"),
  timeline: resolve(__dirname, "src/entries/timeline.ts"),
  toolbar: resolve(__dirname, "src/entries/toolbar.ts"),
  "node-editor": resolve(__dirname, "src/entries/node-editor.ts"),
  "text-editor": resolve(__dirname, "src/entries/text-editor.ts"),
  "image-editor": resolve(__dirname, "src/entries/image-editor.ts"),
  "canvas-viewport": resolve(__dirname, "src/entries/canvas-viewport.ts"),
  "curve-editor": resolve(__dirname, "src/entries/curve-editor.ts"),
  "node-graph": resolve(__dirname, "src/entries/node-graph.ts"),
  "media-grid": resolve(__dirname, "src/entries/media-grid.ts"),
  "thumbnail-strip": resolve(__dirname, "src/entries/thumbnail-strip.ts"),
  "ribbon-group": resolve(__dirname, "src/entries/ribbon-group.ts"),
  "dock-panel": resolve(__dirname, "src/entries/dock-panel.ts"),
  "menu-bar": resolve(__dirname, "src/entries/menu-bar.ts"),
  "command-palette": resolve(__dirname, "src/entries/command-palette.ts"),
  "track-timeline": resolve(__dirname, "src/entries/track-timeline.ts"),
  ruler: resolve(__dirname, "src/entries/ruler.ts"),
  "scope-view": resolve(__dirname, "src/entries/scope-view.ts"),
  viewport: resolve(__dirname, "src/entries/viewport.ts"),
  icons: resolve(__dirname, "src/entries/icons.ts"),
  toast: resolve(__dirname, "src/entries/toast.ts"),
  popover: resolve(__dirname, "src/entries/popover.ts"),
  "popup-menu": resolve(__dirname, "src/entries/popup-menu.ts"),
  modal: resolve(__dirname, "src/entries/modal.ts"),
  "number-field": resolve(__dirname, "src/entries/number-field.ts"),
  "slider-row": resolve(__dirname, "src/entries/slider-row.ts"),
  "property-panel": resolve(__dirname, "src/entries/property-panel.ts"),
  "color-picker": resolve(__dirname, "src/entries/color-picker.ts"),
  outliner: resolve(__dirname, "src/entries/outliner.ts")
};

// ESM 构建：core / lodash-es / mitt 外置，保证 core 只有一份实例。
export default defineConfig({
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: true,
    lib: {
      entry,
      formats: ["es"],
      fileName: (_format, entryName) => (entryName === "index" ? "index.js" : `entries/${entryName}.js`)
    },
    rollupOptions: {
      external: ["@gausszhou/litegui-core", "lodash-es", "mitt"],
      output: {
        chunkFileNames: "chunks/[name]-[hash].js"
      }
    }
  }
});
