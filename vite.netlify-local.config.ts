import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig({
  server: {
    host: "::",
    port: 5173,
    allowedHosts: [
      "planning-biol-spell-fur.trycloudflare.com",
      "helping-exist-ages-upgrading.trycloudflare.com",
      "arab-home-lending-entry.trycloudflare.com",
    ],
    proxy: {
      "/api": {
        target: "http://localhost:8888",
        changeOrigin: true,
        configure: (proxy) => {
          proxy.on("proxyReq", (request) => {
            request.setHeader("origin", "http://localhost:8888");
          });
        },
      },
    },
    watch: {
      ignored: [
        "**/node_modules/**",
        "**/.git/**",
        "**/public/**",
        "**/dist/**"
      ],
    },
  },
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
