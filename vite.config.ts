import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    allowedHosts: [
      "planning-biol-spell-fur.trycloudflare.com",
      "helping-exist-ages-upgrading.trycloudflare.com",
      "arab-home-lending-entry.trycloudflare.com",
    ],
    watch: {
      ignored: [
        "**/node_modules/**",
        "**/.git/**",
        "**/public/**",
        "**/dist/**"
      ]
    },
  },
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
