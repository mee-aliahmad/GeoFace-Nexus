import { defineConfig } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'


function figmaAssetResolver() {
  return {
    name: 'figma-asset-resolver',
    resolveId(id) {
      if (id.startsWith('figma:asset/')) {
        const filename = id.replace('figma:asset/', '')
        return path.resolve(__dirname, 'src/assets', filename)
      }
    },
  }
}

// Root paths owned by the API. Everything else the dev server handles itself.
//
// Safe to proxy at the root because the app uses a hash router: every frontend
// route lives after the '#', so the only real HTTP paths the browser requests
// are '/' and build assets. Nothing here collides with a page.
const API_PATHS = [
  '/auth', '/employees', '/sites', '/shifts', '/attendance', '/alerts',
  '/leave', '/incidents', '/notifications', '/reports', '/audit-log',
  '/admin', '/check-in', '/enroll', '/health', '/verification',
]

const API_TARGET = process.env.VITE_PROXY_TARGET ?? 'http://127.0.0.1:8000'

export default defineConfig({
  plugins: [
    figmaAssetResolver(),
    // The React and Tailwind plugins are both required for Make, even if
    // Tailwind is not being actively used – do not remove them
    react(),
    tailwindcss(),
  ],

  server: {
    // Bind beyond localhost so a tunnel (or the LAN) can reach the dev server.
    host: true,
    // Vite rejects requests carrying an unrecognised Host header, which makes a
    // tunnel return a blank error page until its domain is allowed. Add your
    // own here if you use something other than a Cloudflare quick tunnel.
    allowedHosts: ['.trycloudflare.com'],
    // The API is proxied so the phone talks to ONE https origin.
    //
    // Camera and geolocation are blocked on insecure origins, so testing on a
    // device needs https — and an https page may not call an http API, which
    // browsers block as mixed content. Same-origin proxying sidesteps both,
    // and means no CORS entries and no second tunnel.
    proxy: Object.fromEntries(
      API_PATHS.map((path) => [path, { target: API_TARGET, changeOrigin: true }]),
    ),
  },
  resolve: {
    alias: {
      // Alias @ to the src directory
      '@': path.resolve(__dirname, './src'),
    },
  },

  // File types to support raw imports. Never add .css, .tsx, or .ts files to this.
  assetsInclude: ['**/*.svg', '**/*.csv'],
})
