import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "path";

import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig({
  base: "/",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      // Match TypeScript `paths` alias: `@/*` -> `src/*`
      "@": resolve(__dirname, "./src"),
    },
  },
});
