// node build.mjs          writes dist/FilePlease.html and stamps the version in web/sw.js
// node build.mjs --check  only reports whether both are up to date (the tests run this)
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'

const at = path => new URL(path, import.meta.url)
// Git on Windows may turn \n into \r\n. Browsers hash inline code with \n, so do the same here.
const text = path => readFileSync(at(path), 'utf8').replaceAll('\r\n', '\n')
const hash = (data, form) => createHash('sha256').update(data).digest(form)

// 1. One file with everything inside. The security policy allows exactly these scripts and styles, by hash.
const allowed = { script: [], style: [] }
const inline = (tag, code) => {
  if (code.includes(`</${tag}`)) throw new Error(`Cannot inline code that contains </${tag}`)
  allowed[tag].push(`'sha256-${hash(code, 'base64')}'`)
  return `<${tag}>${code}</${tag}>`
}
const page = text('web/index.html')
  .replace(/<link rel="(manifest|apple-touch-icon)".*\n/g, '')
  .replace(/<link rel="stylesheet" href="(.+?)">/, (_, f) => inline('style', text(`web/${f}`)))
  .replace(/<script src="(.+?)"><\/script>/g, (_, f) => inline('script', text(`web/${f}`)))
  .replace(/content="default-src.*?"/, `content="default-src 'none'; script-src ${allowed.script.join(' ')}; style-src ${allowed.style.join(' ')}; img-src blob: data:; connect-src 'none'; form-action 'none'; base-uri 'none'"`)
  // After the charset, which browsers only look for in the first 1024 bytes.
  .replace('<meta charset="utf-8">', m => `${m}\n<!--\nFilePlease\n${text('LICENSE')}\nIncludes pdf-lib:\n${text('web/vendor/pdf-lib.LICENSE.md')}-->`)

// 2. The installable app only refreshes on devices when this version changes.
const worker = text('web/sw.js')
const listed = JSON.parse(worker.match(/const FILES = (\[[^\]]+\])/)[1].replaceAll("'", '"')).filter(f => f !== './')
const present = readdirSync(at('web'), { recursive: true }).map(f => f.replaceAll('\\', '/'))
  .filter(f => /\.\w+$/.test(f) && f !== 'sw.js' && !f.endsWith('.md'))
if (listed.toSorted().join() !== present.toSorted().join()) throw new Error(`FILES in web/sw.js must list: ${present.join(', ')}`)
const version = hash(listed.map(f => f.endsWith('.png') ? hash(readFileSync(at(`web/${f}`)), 'hex') : text(`web/${f}`)).join('\0'), 'hex').slice(0, 12)
const stamped = worker.replace(/const VERSION = '.*'/, `const VERSION = '${version}'`)

if (process.argv.includes('--check')) {
  if (stamped !== worker || page !== text('dist/FilePlease.html')) throw new Error('Out of date. Run: node build.mjs')
} else {
  mkdirSync(at('dist'), { recursive: true })
  writeFileSync(at('dist/FilePlease.html'), page)
  writeFileSync(at('web/sw.js'), stamped)
}
