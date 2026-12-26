// Carries out a plan inside the browser. The original files are never changed.

// From best looking to smallest: [scale, JPG quality].
const LEVELS = [[1, .92], [1, .85], [1, .75], [1, .65], [1, .55], [.85, .6], [.7, .65], [.7, .5], [.55, .6], [.55, .5],
  [.42, .55], [.32, .55], [.25, .5], [.18, .5], [.12, .5], [.08, .4]]
// shortcut: canvas limit of Safari on iPhone, raise it if photos above 16 megapixels must stay full size.
const MAX_PIXELS = 16e6
const A4 = [595.28, 841.89]

async function redraw(file, type, [scale, quality]) {
  let bitmap
  try { bitmap = await createImageBitmap(file) } catch { throw new Error(t('broken', { name: file.name })) }
  const s = scale * Math.min(1, Math.sqrt(MAX_PIXELS / (bitmap.width * bitmap.height)))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * s))
  canvas.height = Math.max(1, Math.round(bitmap.height * s))
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  if (type === 'image/jpeg') {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise(resolve => canvas.toBlob(resolve, type, quality))
  if (!blob) throw new Error(t('tooLarge', { name: file.name }))
  return blob
}

// Finds the best result that still fits. What it returns has always been measured, never estimated.
async function fitSize(build, plan, name) {
  if (!plan.maxBytes) return build(plan.compress ? [1, .6] : LEVELS[0])
  let [low, high, best] = [0, LEVELS.length - 1, null]
  while (low <= high) {
    const mid = (low + high) >> 1
    const result = await build(LEVELS[mid])
    if (result.size <= plan.maxBytes) { best = result; high = mid - 1 } else low = mid + 1
  }
  if (!best) throw new Error(t('cannotFit', { name, size: formatSize(plan.maxBytes) }))
  return best
}

async function openPdf(file) {
  try { return await PDFLib.PDFDocument.load(await file.arrayBuffer()) } catch (e) {
    throw new Error(t(/encrypted/i.test(e.message) ? 'locked' : 'broken', { name: file.name }))
  }
}

async function buildPdf(files, plan, name) {
  const sources = new Map()
  for (const f of files) if (isPdf(f)) sources.set(f, await openPdf(f))

  return fitSize(async level => {
    const doc = await PDFLib.PDFDocument.create()
    for (const f of files) {
      const source = sources.get(f)
      if (source) {
        for (const page of await doc.copyPages(source, source.getPageIndices())) doc.addPage(page)
        continue
      }
      const jpg = await doc.embedJpg(await (await redraw(f, 'image/jpeg', level)).arrayBuffer())
      const [pageW, pageH] = jpg.width > jpg.height ? [A4[1], A4[0]] : A4
      const { width, height } = jpg.scaleToFit(pageW, pageH)
      doc.addPage([pageW, pageH]).drawImage(jpg, { x: (pageW - width) / 2, y: (pageH - height) / 2, width, height })
    }
    return new Blob([await doc.save()], { type: 'application/pdf' })
  }, plan, name)
}

async function convertImage(file, plan) {
  const type = plan.format === 'png' ? 'image/png' : 'image/jpeg'
  const sameFormat = plan.format === 'keep' || file.type === type
  if (sameFormat && (!plan.compress || (plan.maxBytes && file.size <= plan.maxBytes))) return file
  const result = await fitSize(level => redraw(file, type, level), plan, file.name)
  return sameFormat && result.size >= file.size ? file : result
}

const EXTENSIONS = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

async function runPlan(plan, files, report) {
  if (plan.combine) {
    report(t('combining', { n: files.length }))
    const name = `${plan.name ?? t('combined')}.pdf`
    return [{ name, blob: await buildPdf(files, plan, name) }]
  }
  const results = []
  for (const [i, f] of files.entries()) {
    report(t('working', { i: i + 1, n: files.length, name: f.name }))
    const blob = isPdf(f) ? f : plan.format === 'pdf' ? await buildPdf([f], plan, f.name) : await convertImage(f, plan)
    const base = plan.name ? plan.name + (files.length > 1 ? ` ${i + 1}` : '') : f.name.replace(/\.[^.]+$/, '')
    results.push({ name: `${base}.${EXTENSIONS[blob.type]}`, blob })
  }
  return results
}
