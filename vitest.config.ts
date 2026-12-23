import { defineConfig } from 'vitest/config'
import solidPlugin from 'vite-plugin-solid'

export default defineConfig({
  plugins: [solidPlugin({ hot: false })],
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.{ts,tsx}'],
  },
  resolve: {
    // solid-js は test 用に client 版のエクスポート条件を要求する
    conditions: ['development', 'browser'],
  },
})
