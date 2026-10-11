import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  envDir: '../', // Load the root .env file from the parent directory
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
})
