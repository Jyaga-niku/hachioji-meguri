import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// base: './' にしておくと、ビルド結果（dist）を GitHub Pages などのサブフォルダに置いても動きます
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
})
