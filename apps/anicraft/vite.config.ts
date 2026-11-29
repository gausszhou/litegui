import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  server: {
    host: "127.0.0.1",
    port: 5187,
    strictPort: true
  },
  build: {
    outDir: "../../dist/anicraft",
    emptyOutDir: true
  }
});
