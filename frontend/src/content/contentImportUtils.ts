export type ImportRow = Record<string, string>

function parseDelimited(text: string, delimiter: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (char === '"') {
      if (quoted && text[i + 1] === '"') { cell += '"'; i++ }
      else quoted = !quoted
    } else if (char === delimiter && !quoted) {
      row.push(cell); cell = ''
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[i + 1] === '\n') i++
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += char
  }
  if (quoted) throw new Error('Tệp CSV có dấu ngoặc kép chưa được đóng.')
  row.push(cell)
  if (row.some(value => value.length) || rows.length === 0) rows.push(row)
  return rows
}

export function parseImportCsv(text: string): ImportRow[] {
  const normalized = text.replace(/^\uFEFF/, '')
  const firstLine = normalized.split(/\r?\n/, 1)[0] ?? ''
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ','
  const table = parseDelimited(normalized, delimiter)
  const headers = (table.shift() ?? []).map(value => value.trim().toLowerCase())
  if (!headers.length || headers.every(header => !header)) throw new Error('Tệp CSV thiếu dòng tiêu đề cột.')
  return table.filter(row => row.some(value => value.trim())).map(row => Object.fromEntries(headers.map((header, index) => [header, (row[index] ?? '').trim()])))
}

export function parseImportFile(file: File): Promise<ImportRow[]> {
  const extension = file.name.toLowerCase().split('.').pop()
  if (file.size > 10 * 1024 * 1024) return Promise.reject(new Error('Tệp import vượt quá giới hạn 10 MB.'))
  if (extension === 'csv') return file.text().then(parseImportCsv)
  if (extension !== 'xlsx') return Promise.reject(new Error('Chỉ hỗ trợ tệp .csv và .xlsx.'))
  return file.arrayBuffer().then(async buffer => {
    const { unzipSync, strFromU8 } = await import('fflate')
    const archive = unzipSync(new Uint8Array(buffer))
    const readXml = (path: string) => {
      const bytes = archive[path]
      if (!bytes) throw new Error(`Tệp Excel thiếu thành phần ${path}.`)
      const document = new DOMParser().parseFromString(strFromU8(bytes), 'application/xml')
      if (document.querySelector('parsererror')) throw new Error('Không đọc được cấu trúc XML trong tệp Excel.')
      return document
    }
    const workbook = readXml('xl/workbook.xml')
    const sheetElement = workbook.getElementsByTagName('sheet').item(0)
    if (!sheetElement) throw new Error('Tệp Excel không có trang tính.')
    const relationId = sheetElement.getAttribute('r:id') || sheetElement.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id')
    const relationships = readXml('xl/_rels/workbook.xml.rels')
    const relation = [...relationships.getElementsByTagName('Relationship')].find(item => item.getAttribute('Id') === relationId)
    const target = relation?.getAttribute('Target')
    if (!target) throw new Error('Không xác định được trang tính Excel đầu tiên.')
    const sheetPath = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`
    const sheet = readXml(sheetPath.replace(/^xl\/\.\.\//, ''))
    const shared = archive['xl/sharedStrings.xml'] ? readXml('xl/sharedStrings.xml') : null
    const sharedStrings = shared ? [...shared.getElementsByTagName('si')].map(item => [...item.getElementsByTagName('t')].map(text => text.textContent || '').join('')) : []
    const rows = [...sheet.getElementsByTagName('row')].map(rowElement => {
      const cells: string[] = []
      for (const cell of [...rowElement.getElementsByTagName('c')]) {
        const ref = cell.getAttribute('r') || ''
        const columnLetters = ref.match(/^[A-Z]+/i)?.[0]?.toUpperCase() || 'A'
        const columnIndex = [...columnLetters].reduce((index, letter) => index * 26 + letter.charCodeAt(0) - 64, 0) - 1
        const type = cell.getAttribute('t')
        const value = cell.getElementsByTagName('v').item(0)?.textContent ?? ''
        const text = type === 's' ? sharedStrings[Number(value)] ?? '' : type === 'inlineStr' ? [...cell.getElementsByTagName('t')].map(item => item.textContent || '').join('') : value
        cells[columnIndex] = text
      }
      return cells.map(value => value ?? '')
    })
    const [rawHeaders, ...data] = rows
    const headers = (rawHeaders ?? []).map(value => String(value).trim().toLowerCase())
    if (!headers.length || headers.every(header => !header)) throw new Error('Tệp Excel thiếu dòng tiêu đề cột.')
    return data.filter(row => row.some(value => String(value).trim())).map(row => Object.fromEntries(headers.map((header, index) => [header, String(row[index] ?? '').trim()])))
  })
}

export function csvTemplate(headers: string[], sample: string[]): string {
  const quote = (value: string) => `"${value.replaceAll('"', '""')}"`
  return `\uFEFF${[headers, sample].map(row => row.map(quote).join(',')).join('\r\n')}`
}

export function downloadCsvTemplate(name: string, headers: string[], sample: string[]) {
  const url = URL.createObjectURL(new Blob([csvTemplate(headers, sample)], { type: 'text/csv;charset=utf-8' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  URL.revokeObjectURL(url)
}
