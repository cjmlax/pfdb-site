import { defineConfig, loadEnv, type ProxyOptions } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// `npm run dev` only: shows the live site's data and images locally. Teable reads
// go through here so TEABLE_DEV_TOKEN (see .env.example) is added on this side and
// never reaches the browser. Only reads are forwarded, and only these paths, so
// local testing can't change anything on the live site.
function devProxy(token: string | undefined): Record<string, ProxyOptions> {
  const readOnly: ProxyOptions['bypass'] = req => (req.method === 'GET' ? undefined : false)
  return {
    '/teable-api/': {
      target: 'https://teable.pfdatabase.com',
      changeOrigin: true,
      rewrite: path => path.replace(/^\/teable-api/, '/api'),
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      bypass: readOnly,
    },
    '/api/image/': {
      target: 'https://pfdatabase.com',
      changeOrigin: true,
      bypass: readOnly,
    },
  }
}

export default defineConfig(({ command, mode, isPreview }) => {
  const dev = command === 'serve' && !isPreview
  const token = dev ? loadEnv(mode, process.cwd(), 'TEABLE_').TEABLE_DEV_TOKEN?.trim() : undefined
  if (dev && !token) console.warn('TEABLE_DEV_TOKEN is not set, so Teable data will not load. See .env.example.')
  return {
    plugins: [
      react(),
      tailwindcss(),
    ],
    server: dev ? { proxy: devProxy(token) } : undefined,
  }
})
