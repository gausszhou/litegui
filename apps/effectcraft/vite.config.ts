import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  server: {
    host: "127.0.0.1",
    port: 5190,
    strictPort: true
  },
  build: {
    outDir: "../../dist/effectcraft",
    emptyOutDir: true
  }
});
