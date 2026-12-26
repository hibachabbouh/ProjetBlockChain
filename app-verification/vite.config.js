import { defineConfig } from "vite";

export default defineConfig({
  server: {
    port: 5174,
    strictPort: true,
    proxy: {
      "/rpc": {
        target: "http://127.0.0.1:8547",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/rpc/, "") || "/",
      },
    },
  },
});
