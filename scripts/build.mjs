// dist/ を作り直す。src/ の TypeScript を tsc で JavaScript と型の宣言にし(Solid の部品は JSX のまま .jsx)、
// 編集画面の CSS を写す。dist/ はリポジトリに入れる(git の依存として取り込むアプリは、取り込むときに
// ビルドしないため)。CI は、ビルドし直した dist/ がリポジトリのものと同じかを確かめる。
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
rmSync(new URL('../dist', import.meta.url), { recursive: true, force: true })
execFileSync(
  process.execPath,
  [
    new URL('../node_modules/typescript/bin/tsc', import.meta.url).pathname,
    '-p',
    'tsconfig.build.json',
  ],
  {
    cwd: root,
    stdio: 'inherit',
  },
)
mkdirSync(new URL('../dist/editor', import.meta.url), { recursive: true })
copyFileSync(
  new URL('../src/editor/editor.css', import.meta.url),
  new URL('../dist/editor/editor.css', import.meta.url),
)
