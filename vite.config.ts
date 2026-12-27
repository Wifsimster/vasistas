import { cpSync } from "node:fs"
import { defineConfig } from "vite"

// Le moteur de suivi du visage est servi par l'application : rien ne vient d'Internet.
for (const file of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) {
  cpSync(`node_modules/@mediapipe/tasks-vision/wasm/${file}`, `public/wasm/${file}`)
}

export default defineConfig({
  clearScreen: false,
  server: { port: 1430, strictPort: true, watch: { ignored: ["**/src-tauri/**"] } },
  build: { target: "chrome120", chunkSizeWarningLimit: 1500 },
})
