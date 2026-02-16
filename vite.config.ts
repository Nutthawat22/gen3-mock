import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/ros': {
        target: 'ws://localhost:9090',
        ws: true,
        rewrite: (path) => path.replace(/^\/ros/, '')
      }
    }
  },
  resolve: {
    alias: {
      '@': '/src',
      '@components': '/src/components',
      '@hooks': '/src/hooks',
      '@services': '/src/services',
      '@shared': '/src/shared',
      '@utils': '/src/utils',
      '@config': '/src/config',
      '@types': '/src/types',
      '@pages': '/src/pages',
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-konva': ['konva', 'react-konva', 'use-image'],
          'vendor-ui': ['lucide-react', 'react-grid-layout'],
        },
      },
    },
  },
})
