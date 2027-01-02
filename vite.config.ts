import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import istanbul from "vite-plugin-istanbul";
import { developmentBackend } from "./dev/backend.ts";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    developmentBackend(),
    istanbul({
      include: "src/**/*",
      exclude: ["node_modules", "dist", "tests"],
      requireEnv: true,
    }),
  ],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
});
