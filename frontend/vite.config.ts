import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/postcss";
import autoprefixer from "autoprefixer";
import projectsCssFilter from "./src/lib/projectsCssFilter.ts";
import { projectsI18nPlugin } from "./src/lib/projectsI18nPlugin.ts";
import { aboutI18nPlugin } from "./src/lib/aboutI18nPlugin.ts";
import { pageStylesPlugin } from "./src/lib/pageStylesPlugin.ts";
import { djangoAccountProxy } from "./vite.django-proxy.ts";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ command }) => ({
  plugins: [react(), projectsI18nPlugin(), aboutI18nPlugin(), pageStylesPlugin()],
  css: { postcss: { plugins: [tailwindcss(), autoprefixer(), projectsCssFilter()] } },
  root: path.resolve(__dirname),
  base: command === "serve" ? "/" : "/static/portfolio-dist/",
  resolve: {
    alias: {
      react: "preact/compat",
      "react-dom": "preact/compat",
      "react-dom/client": "preact/compat/client",
      "react/jsx-runtime": "preact/jsx-runtime",
    },
  },
  build: {
    outDir: path.resolve(__dirname, "../server/assets/portfolio-dist"),
    emptyOutDir: true,
    manifest: true,
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, "src/main.tsx"),
        home: path.resolve(__dirname, "src/home.ts"),
        "home-rendering": path.resolve(__dirname, "src/home-rendering.css"),
        about: path.resolve(__dirname, "src/about.tsx"),
        projects: path.resolve(__dirname, "src/projects.ts"),
        "project-detail": path.resolve(__dirname, "src/project-detail.ts"),
        "project-detail-app": path.resolve(__dirname, "src/project-detail.tsx"),
        "projects-app": path.resolve(__dirname, "src/projects.tsx"),
        "site": path.resolve(__dirname, "src/site.css"),
        "about-shell": path.resolve(__dirname, "src/about-shell.css"),
        "mobile-pages": path.resolve(__dirname, "src/mobile-pages.css"),
        "project-detail-page": path.resolve(__dirname, "src/project-detail-page.css"),
        "project-detail-rendering": path.resolve(__dirname, "src/project-detail-rendering.css"),
        "projects-page": path.resolve(__dirname, "src/projects-page.css"),
        "header-nav": path.resolve(__dirname, "src/header-nav.css"),
        "homepage-layout": path.resolve(__dirname, "src/homepage-layout.css"),
        "about-page": path.resolve(__dirname, "src/about-page.css"),
        "homepage": path.resolve(__dirname, "src/components/home/HomePage.css"),
        "hero": path.resolve(__dirname, "src/components/home/hero/Hero.css"),
        "weather-page": path.resolve(__dirname, "src/components/weather/WeatherPage.css"),
        "technical-label": path.resolve(__dirname, "src/components/shared/TechnicalLabel.css"),
        "faq-section": path.resolve(__dirname, "src/components/home/FaqSection.css"),
        "technology-proof-section": path.resolve(__dirname, "src/components/home/TechnologyProofSection.css"),
      },
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/three")) return "three-vendor";
          if (id.includes("node_modules/preact")) return "preact-vendor";
          return undefined;
        },
      },
    },
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: {
      ...djangoAccountProxy(),
      "/botanic": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
      "/shop": { target: "http://127.0.0.1:8000", changeOrigin: true },
      "/vertragsgenerator": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
      "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
      "/deutschlive": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
      "/deutschLive": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
      },
    },
  },
}));
