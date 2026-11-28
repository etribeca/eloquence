import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'

// `npm run ipad` sert l'app en HTTPS sur le réseau local :
// Safari n'autorise le micro que sur une page sécurisée.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), ...(mode === 'ipad' ? [basicSsl()] : [])],
}))
