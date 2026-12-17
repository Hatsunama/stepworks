import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Connect } from 'vite'
import { serveKinect } from './scripts/kinect/bridge.mjs'

const root = path.dirname(fileURLToPath(import.meta.url))

function attachKinect({ middlewares }: { middlewares: Connect.Server }) {
  middlewares.use('/kinect', (req, res, next) => {
    serveKinect(req, res).catch(next)
  })
}

export default defineConfig({
  plugins: [react(), tailwindcss(), {
    name: 'stepworks-kinect',
    configureServer: attachKinect,
    configurePreviewServer: attachKinect,
  }],
  resolve: {
    alias: {
      '@': path.resolve(root, 'src'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 4783,
    strictPort: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4783,
    strictPort: true,
  },
})
