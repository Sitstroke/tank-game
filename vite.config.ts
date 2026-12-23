import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
const api = 'http://127.0.0.1:3001'
const proxy = { '/api': api, '/matchmake': api }
export default defineConfig({ plugins: [react()], server: { proxy }, preview: { proxy } })
