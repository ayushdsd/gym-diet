import { defineConfig } from 'vite'

// One self-contained script: the app embeds it in an HTML string (see build-html.mjs).
// `npm run dev` serves dev/ as well, where a local copy of the 3D data can be linked as dev/data.
export default defineConfig(({ command }) => ({
  publicDir: command === 'serve' ? 'dev' : false,
  server: { port: 5198, strictPort: true },
  build: {
    target: 'es2020',
    outDir: 'dist',
    emptyOutDir: true,
    modulePreload: false,
    rollupOptions: {
      input: 'index.html',
      output: { codeSplitting: false, entryFileNames: 'player.js' },
    },
  },
}))
