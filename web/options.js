// Turns the chosen options into a plan. Never touches file contents.

const isPdf = f => f.type === 'application/pdf'

// "1.5" and "1,5" both work. "1.500" is refused because it means 1500 in some countries and 1.5 in others.
function toBytes(text, unit) {
  if (!/^\d+([.,]\d{1,2})?$/.test(text.trim())) return null
  // 1 MB = 1,000,000 bytes, so the result also fits on sites that count 1,048,576.
  return Math.floor(Number(text.trim().replace(',', '.')) * (unit === 'MB' ? 1e6 : 1e3)) || null
}

const cleanName = name => name.trim().replace(/\.(pdf|jpe?g|png|webp)$/i, '')
  .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').replace(/^[.\s]+|[.\s]+$/g, '')

// options: { format: keep|pdf|jpg|png, combine, size: original|smaller|custom|<bytes>, customSize, unit, name }
// files: [{ name, type, size }]. `problem` and `notes` hold [text key, values]; a problem means it cannot run yet.
function makePlan(options, files) {
  const pdfs = files.filter(isPdf)
  const images = files.filter(f => !isPdf(f))
  const compress = options.size !== 'original'
  const plan = {
    format: options.format,
    combine: options.format === 'pdf' && options.combine && files.length > 1,
    compress,
    maxBytes: options.size === 'custom' ? toBytes(options.customSize, options.unit) : Number(options.size) || null,
    name: cleanName(options.name) || null,
    notes: [],
    problem: null,
  }
  const refuse = (...problem) => ({ ...plan, problem })

  if (options.size === 'custom' && !plan.maxBytes) return refuse('sizeInvalid')
  if (pdfs.length && (plan.format === 'jpg' || plan.format === 'png')) return refuse('pdfToImage')
  if (compress && !plan.combine) {
    const tooBig = plan.maxBytes ? pdfs.find(f => f.size > plan.maxBytes) : pdfs[0]
    if (tooBig) return refuse('pdfCompress', { name: tooBig.name })
  }
  if (!plan.combine && !plan.name && (!images.length || (plan.format === 'keep' && !compress))) return refuse('nothingToDo')

  if (compress && plan.format === 'keep' && images.some(f => f.type !== 'image/jpeg')) plan.notes.push(['noteJpg'])
  if (compress && plan.combine && pdfs.length) plan.notes.push(['notePdfKept'])
  return plan
}

if (typeof module !== 'undefined') module.exports = { makePlan, toBytes, cleanName }
