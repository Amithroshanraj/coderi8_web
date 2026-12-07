import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { webinarMetadata, webinarPageTitle } from "./src/features/webinar/metadata";

function webinarHtml(): Plugin {
  const escapeHtml = (value: string) => value.replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

  return {
    name: "coderi8-webinar-html",
    apply: "build",
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const entry = bundle["index.html"];
        if (entry?.type !== "asset" || typeof entry.source !== "string") {
          this.error("The webinar page requires the built index.html.");
          return;
        }
        let html = entry.source.replace(/<title>([^<]*)<\/title>/, (_, original: string) =>
          `<title data-site-value="${original}">${escapeHtml(webinarPageTitle)}</title>`);
        for (const { element, key, name, attribute, value } of webinarMetadata) {
          const tag = new RegExp(`<${element} ${key}="${name}" ${attribute}="([^"]*)"`);
          html = html.replace(tag, (_, original: string) =>
            `<${element} ${key}="${name}" ${attribute}="${escapeHtml(value)}" data-site-value="${original}"`);
        }
        this.emitFile({ type: "asset", fileName: "webinar/index.html", source: html });
      },
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    watch: {
      ignored: [
        "**/node_modules/**",
        "**/.git/**",
        "**/public/**",
        "**/dist/**"
      ]
    },
  },
  plugins: [react(), webinarHtml()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
