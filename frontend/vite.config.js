import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// "npm run build -- --mode vista" genera un único HTML que se abre con doble clic
export default defineConfig(({ mode }) => ({
  server: { proxy: { '/api': 'http://localhost:3000' } },
  plugins: [react(), ...(mode === 'vista' ? [viteSingleFile()] : [])],
}))
