// リポジトリの例のファイル(examples/)を、この検査に通す。正しい例はエラーも警告も無く、
// 壊した例(examples/invalid/)は、それぞれが示す規則のエラーになる(README の表)。
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import {
  checkMasumel,
  serializeMasumel,
  type MasumelApp,
  type MasumelCheckOptions,
} from '../src/index.js'

// テストはリポジトリの直下で動かす(npm test)
const dir = join(process.cwd(), 'examples')
const options = (app: MasumelApp): MasumelCheckOptions => ({
  app,
  locales: ['ja', 'en'],
  standardBases: [`${app}-standard/1`, `${app}-standard/2`, `${app}-standard/3`],
  isKnownIcon: () => true,
})
const read = (name: string) => parse(readFileSync(join(dir, name), 'utf8')) as { app: MasumelApp }

describe('examples/ の正しい例', () => {
  const files = readdirSync(dir).filter((f) => f.endsWith('.yaml'))
  it('例がある', () => expect(files.length).toBeGreaterThan(0))
  for (const file of files) {
    it(`${file}: エラーも警告も無く、書き出して読み直しても同じ`, () => {
      const data = read(file)
      const result = checkMasumel(data, options(data.app))
      expect(result.errors).toEqual([])
      expect(result.warnings).toEqual([])
      const again = checkMasumel(parse(serializeMasumel(result.doc!)), options(data.app))
      expect(again.doc).toEqual(result.doc)
    })
  }
})

describe('examples/invalid/ の壊した例', () => {
  const expected: Record<string, string> = {
    'libra-screen-id-builtin-name.yaml': 'appScreenId',
    'libra-screen-to-builtin-name.yaml': 'appScreenTarget',
    'esuna-screen-id-builtin-name.yaml': 'appScreenId',
    'esuna-screen-to-builtin-name.yaml': 'appScreenTarget',
    'esuna-pattern.yaml': 'appPanelType',
    'libra-bbs-no-boards.yaml': 'boardsCount',
    // Schema が見ない規則だけを破る(Schema は受け入れる。scripts/check-invalid-examples.py の APP_ONLY)
    'esuna-caregiver-missing.yaml': 'caregiverMissing',
    'esuna-bbs-duplicate-board.yaml': 'duplicateBoard',
  }
  const files = readdirSync(join(dir, 'invalid')).filter((f) => f.endsWith('.yaml'))
  it('README の表の例が全部ある', () => expect(files.sort()).toEqual(Object.keys(expected).sort()))
  for (const file of files) {
    it(`${file}: ${expected[file]} のエラーになる`, () => {
      const data = read(`invalid/${file}`)
      const result = checkMasumel(data, options(data.app))
      expect(result.doc).toBeNull()
      expect(result.errors.map((e) => e.code)).toContain(expected[file])
    })
  }
  it('esuna-caregiver-missing.yaml: エラーは caregiverMissing の 1 つだけで、警告も無い', () => {
    const data = read('invalid/esuna-caregiver-missing.yaml')
    const result = checkMasumel(data, options(data.app))
    expect(result.errors.map((e) => e.code)).toEqual(['caregiverMissing'])
    expect(result.warnings).toEqual([])
  })
  it('bbs の壊した例と Schema が見ない規則の例は、エラーがその規則の 1 つだけで、警告も無い', () => {
    for (const [file, code] of [
      ['esuna-caregiver-missing.yaml', 'caregiverMissing'],
      ['esuna-bbs-duplicate-board.yaml', 'duplicateBoard'],
      ['libra-bbs-no-boards.yaml', 'boardsCount'],
    ]) {
      const data = read(`invalid/${file}`)
      const result = checkMasumel(data, options(data.app))
      expect(result.errors.map((e) => e.code)).toEqual([code])
      expect(result.warnings).toEqual([])
    }
  })
})
