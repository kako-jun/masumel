// 公開ページ(GitHub Pages)の URL。JSON Schema の $id と、仕様・README・公開ページの入口に書いた URL が
// 食い違わないことを確かめる(組み立てられるかは CI の pages の仕事で確かめる)。
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const PUBLIC = 'https://kako-jun.github.io/masumel/'
const SCHEMA_URL = `${PUBLIC}schema/masumel-1.schema.json`
const read = (name: string) => readFileSync(join(process.cwd(), name), 'utf8')

describe('公開ページの URL', () => {
  it('JSON Schema の $id は、公開ページの JSON Schema の URL', () => {
    expect(JSON.parse(read('schema/masumel-1.schema.json')).$id).toBe(SCHEMA_URL)
  })

  for (const file of ['docs/spec.ja.md', 'docs/spec.md', 'README.md', 'README.ja.md', 'index.md']) {
    it(`${file} に JSON Schema の URL がある`, () => expect(read(file)).toContain(SCHEMA_URL))
  }

  it('公開ページに載せないもの(コード・テスト)を、_config.yml で外している', () => {
    const config = read('_config.yml')
    for (const name of [
      'src',
      'test',
      'dist',
      'scripts',
      'node_modules',
      'README.md',
      'README.ja.md',
    ])
      expect(config).toMatch(new RegExp(`^  - ${name.replace('.', '\\.')}$`, 'm'))
  })
})
