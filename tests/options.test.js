// Run with: node --test
const test = require('node:test')
const assert = require('node:assert')
const { makePlan, toBytes, cleanName } = require('../web/options.js')
const { STRINGS } = require('../web/i18n.js')

const defaults = { format: 'pdf', combine: true, size: 'original', customSize: '', unit: 'MB', name: '' }
const plan = (options, ...files) => makePlan({ ...defaults, ...options }, files)
const jpg = { name: 'a.jpg', type: 'image/jpeg', size: 3e6 }
const png = { name: 'b.png', type: 'image/png', size: 3e6 }
const pdf = { name: 'c.pdf', type: 'application/pdf', size: 5e5 }

test('size limits', () => {
  assert.strictEqual(toBytes('1.5', 'MB'), 15e5)
  assert.strictEqual(toBytes(' 1,5 ', 'MB'), 15e5)
  assert.strictEqual(toBytes('200', 'KB'), 2e5)
  for (const bad of ['', '0', '-1', 'abc', '1.500', '1e3']) assert.strictEqual(toBytes(bad, 'MB'), null, bad)
})

test('names are safe to save', () => {
  assert.strictEqual(cleanName(' Report.pdf '), 'Report')
  assert.strictEqual(cleanName('a/b:c'), 'a-b-c')
  assert.strictEqual(cleanName('v1.2'), 'v1.2')
  assert.strictEqual(cleanName('...'), '')
})

test('combine only applies to a PDF made from several files', () => {
  assert.strictEqual(plan({}, jpg, pdf).combine, true)
  assert.strictEqual(plan({}, jpg).combine, false)
  assert.strictEqual(plan({ format: 'jpg' }, jpg, png).combine, false)
  assert.strictEqual(plan({ combine: false }, jpg, png).combine, false)
})

test('options that cannot work are refused before running', () => {
  const refused = (key, options, ...files) => assert.strictEqual(plan(options, ...files).problem?.[0], key)
  refused('sizeInvalid', { size: 'custom', customSize: 'x' }, jpg)
  refused('pdfToImage', { format: 'jpg' }, jpg, pdf)
  refused('pdfCompress', { size: 'smaller' }, pdf)
  refused('pdfCompress', { size: '200000', format: 'keep' }, jpg, pdf)
  refused('nothingToDo', {}, pdf)
  refused('nothingToDo', { format: 'keep' }, jpg)
  refused(undefined, { format: 'keep', name: 'x' }, pdf)
  refused(undefined, { size: '1000000' }, jpg, pdf)
})

test('side effects are announced', () => {
  assert.deepStrictEqual(plan({ format: 'keep', size: 'smaller' }, png).notes, [['noteJpg']])
  assert.deepStrictEqual(plan({ size: 'smaller' }, jpg, pdf).notes, [['notePdfKept']])
})

test('every language has the same texts and placeholders', () => {
  const shape = s => Object.entries(s).map(([k, v]) => [k, (v.match(/\{\w+\}/g) ?? []).sort()])
  for (const code in STRINGS) assert.deepStrictEqual(shape(STRINGS[code]), shape(STRINGS.en), code)
})

test('the single file and the installable app are up to date', async () => {
  process.argv.push('--check')
  await import('../build.mjs')
})
