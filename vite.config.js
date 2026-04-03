import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages deploy under repo name
export default defineConfig({
  plugins: [react()],
  base: '/trade-journal/',
})
