import { fileURLToPath, URL } from "node:url"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vitest/config"

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    // A test may take 30 s, not the default 5 s. In the full run of ~97 files at once, a test that takes 3 s alone can take more than 5 s on a busy computer (Packets 07B1, 13D and 13E1).
    testTimeout: 30000,
  },
})
