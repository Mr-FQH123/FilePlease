const $ = id => document.getElementById(id)
const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
let files = []
let plan = null
let links = []

// Text always goes in as text, because a file name can contain anything.
function el(tag, content, props = {}) {
  const e = Object.assign(document.createElement(tag), props)
  e.append(...[content].flat())
  return e
}

function fileButton(symbol, label, disabled, action) {
  const b = el('button', symbol, { type: 'button', disabled, onclick: () => { action(); changed() } })
  b.setAttribute('aria-label', label)
  return b
}

function render() {
  $('files').replaceChildren(...files.map((f, i) => el('li', [
    el('span', f.name, { className: 'name', title: f.name }),
    el('span', formatSize(f.size), { className: 'size' }),
    fileButton('↑', t('moveUp', f), i === 0, () => files.splice(i - 1, 2, f, files[i - 1])),
    fileButton('↓', t('moveDown', f), i === files.length - 1, () => files.splice(i, 2, files[i + 1], f)),
    fileButton('×', t('remove', f), false, () => files.splice(i, 1)),
  ])))

  const form = $('form').elements
  const options = {
    format: form.format.value, combine: form.combine.checked, size: form.size.value,
    customSize: form.customSize.value, unit: form.unit.value, name: form.name.value,
  }
  $('combine-row').hidden = options.format !== 'pdf' || files.length < 2
  $('custom').hidden = options.size !== 'custom'
  plan = files.length ? makePlan(options, files) : null
  $('start').disabled = !plan || !!plan.problem
  $('notice').replaceChildren(...(plan?.problem ? [plan.problem] : plan?.notes ?? []).map(n => el('p', t(...n))))
}

function changed() {
  links.forEach(a => URL.revokeObjectURL(a.href))
  links = []
  $('results').hidden = true
  $('status').textContent = $('rejected').textContent = ''
  render()
}

function addFiles(added) {
  files.push(...[...added].filter(f => TYPES.has(f.type)))
  changed()
  const rejected = [...added].filter(f => !TYPES.has(f.type))
  if (rejected.length) $('rejected').textContent = t('unsupported', { names: rejected.map(f => f.name).join(', ') })
}

function setLanguage(code) {
  lang = document.documentElement.lang = $('lang').value = code
  for (const e of document.querySelectorAll('[data-i18n]')) e.textContent = t(e.dataset.i18n)
  for (const e of document.querySelectorAll('[data-i18n-label]')) e.setAttribute('aria-label', t(e.dataset.i18nLabel))
  for (const e of document.querySelectorAll('[data-i18n-placeholder]')) e.placeholder = t(e.dataset.i18nPlaceholder)
  for (const o of $('size').options) if (Number(o.value)) o.textContent = t('upTo', { size: formatSize(Number(o.value)) })
  $('status').textContent = $('rejected').textContent = ''
  render()
}

$('pick').onchange = e => { addFiles(e.target.files); e.target.value = '' }
$('inputs').addEventListener('input', e => { if (e.target !== $('pick')) changed() })
$('lang').onchange = e => {
  setLanguage(e.target.value)
  try { localStorage.setItem('fileplease-lang', lang) } catch { /* storage blocked: the choice lasts until reload */ }
}

// The whole page accepts files, so a missed drop does not make the browser leave the page.
addEventListener('dragover', e => { e.preventDefault(); $('drop').classList.add('ready') })
addEventListener('dragleave', e => { if (!e.relatedTarget) $('drop').classList.remove('ready') })
addEventListener('drop', e => {
  e.preventDefault()
  $('drop').classList.remove('ready')
  if (!$('inputs').disabled) addFiles(e.dataTransfer.files)
})

$('form').onsubmit = async e => {
  e.preventDefault()
  if ($('start').disabled) return
  changed()
  $('inputs').disabled = $('start').disabled = $('lang').disabled = true
  try {
    const results = await runPlan(plan, files, text => { $('status').textContent = text })
    links = results.map(r => el('a', r.name, { href: URL.createObjectURL(r.blob), download: r.name, onclick: save(r) }))
    $('results').querySelector('ul').replaceChildren(...results.map((r, i) =>
      el('li', [links[i], el('span', formatSize(r.blob.size), { className: 'size' })])))
    $('download-all').hidden = results.length < 2
    $('results').hidden = false
    $('status').textContent = ''
    $('results').querySelector('h2').focus()
  } catch (err) {
    $('status').textContent = t('failed', { reason: err.message })
  } finally {
    $('inputs').disabled = $('start').disabled = $('lang').disabled = false
  }
}

// In the Android app a link cannot download, so the file goes to MainActivity.java in pieces.
async function saveOnAndroid({ name, blob }) {
  try {
    AndroidFiles.open(name, blob.type)
    const step = 3 * 2 ** 18 // A multiple of 3, so the base64 pieces have no padding in the middle.
    for (let i = 0; i < blob.size; i += step) {
      const url = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.onerror = () => reject(reader.error)
        reader.readAsDataURL(blob.slice(i, i + step))
      })
      AndroidFiles.write(url.slice(url.indexOf(',') + 1))
    }
    AndroidFiles.close()
    $('status').textContent = t('saved', { name })
  } catch {
    try { AndroidFiles.discard() } catch { /* nothing left to clean up */ }
    $('status').textContent = t('notSaved', { name })
  }
}

let saving = Promise.resolve()
const save = result => e => {
  if (!window.AndroidFiles) return
  e.preventDefault()
  saving = saving.then(() => saveOnAndroid(result)) // One at a time: the app writes a single file at once.
}

$('download-all').onclick = async () => {
  for (const a of links) {
    a.click()
    await new Promise(r => setTimeout(r, 300)) // Chrome drops downloads that start at the same moment.
  }
}

let saved = null
try { saved = localStorage.getItem('fileplease-lang') } catch { /* storage blocked */ }
setLanguage(STRINGS[saved] ? saved : navigator.language.startsWith('id') ? 'id' : 'en')

// Installable copy only. The single-file version has everything inside already.
if (location.protocol.startsWith('http')) navigator.serviceWorker?.register('sw.js').catch(() => {})
