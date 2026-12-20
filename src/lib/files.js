import Papa from 'papaparse'

const isNative = () => !!window.Capacitor?.isNativePlatform?.()

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1])
    r.onerror = reject
    r.readAsDataURL(blob)
  })
}

// Enregistre un fichier : téléchargement sur PC, partage (Drive, mail, Fichiers…) sur Android
export async function saveFile(blob, filename) {
  if (isNative()) {
    const { Filesystem, Directory } = await import('@capacitor/filesystem')
    const { Share } = await import('@capacitor/share')
    const data = await blobToBase64(blob)
    const res = await Filesystem.writeFile({ path: filename, data, directory: Directory.Cache })
    await Share.share({ title: filename, url: res.uri, dialogTitle: 'Enregistrer ou partager' })
    return
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export const stamp = () => new Date().toISOString().slice(0, 10)

// rows : tableau d'objets ; columns : [{ key, label, width? }]
export async function exportXlsx(filename, sheets) {
  const { default: ExcelJS } = await import('exceljs')
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Vestiaire'
  for (const { name, columns, rows } of sheets) {
    const ws = wb.addWorksheet(name.slice(0, 31))
    ws.columns = columns.map((c) => ({ header: c.label, key: c.key, width: c.width || Math.max(12, c.label.length + 2) }))
    ws.getRow(1).font = { bold: true }
    ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEDE6D6' } }
    ws.views = [{ state: 'frozen', ySplit: 1 }]
    rows.forEach((r) => ws.addRow(r))
  }
  const buf = await wb.xlsx.writeBuffer()
  await saveFile(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), filename)
}

export async function exportCsv(filename, columns, rows) {
  // Neutralise les formules (=, +, -, @) qu'Excel exécuterait à l'ouverture du CSV
  const safe = (v) => (typeof v === 'string' && /^[=+\-@]/.test(v) ? `'${v}` : v ?? '')
  const data = rows.map((r) => Object.fromEntries(columns.map((c) => [c.label, safe(r[c.key])])))
  const csv = Papa.unparse(data, { delimiter: ';' })
  await saveFile(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }), filename)
}

// Lit un fichier .xlsx ou .csv et renvoie un tableau d'objets indexés par l'en-tête
export async function readTable(file) {
  const name = file.name.toLowerCase()
  if (name.endsWith('.csv') || name.endsWith('.txt')) {
    const text = await file.text()
    const res = Papa.parse(text.replace(/^\ufeff/, ''), { header: true, skipEmptyLines: true, delimitersToGuess: [';', ',', '\t'] })
    return res.data
  }
  if (name.endsWith('.xlsx')) {
    const { default: ExcelJS } = await import('exceljs')
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(await file.arrayBuffer())
    const ws = wb.worksheets[0]
    if (!ws) return []
    const headers = []
    ws.getRow(1).eachCell({ includeEmpty: true }, (cell, i) => { headers[i] = String(cell.text ?? '').trim() })
    const out = []
    ws.eachRow((row, n) => {
      if (n === 1) return
      const o = {}
      let any = false
      headers.forEach((h, i) => {
        if (!h) return
        const v = row.getCell(i).text
        o[h] = v == null ? '' : String(v).trim()
        if (o[h]) any = true
      })
      if (any) out.push(o)
    })
    return out
  }
  throw new Error('Format non pris en charge : utilisez un fichier .xlsx ou .csv')
}
