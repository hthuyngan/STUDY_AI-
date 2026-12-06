const DELIMITED_MATH = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\$[^$\n]+?\$|\\\([\s\S]+?\\\))/g

type Delimiter = { open: string; close: string; display: boolean }
const delimiters: Delimiter[] = [
  { open: '$$', close: '$$', display: true },
  { open: '\\[', close: '\\]', display: true },
  { open: '\\(', close: '\\)', display: false },
  { open: '$', close: '$', display: false },
]

/** Read structured lesson fields regardless of DTO JSON naming policy. */
export function readStudentLessonField(data: Record<string, unknown>, field: string): unknown {
  const key = Object.keys(data).find(candidate => candidate.toLowerCase() === field.toLowerCase())
  return key === undefined ? undefined : data[key]
}

function enclosingDelimiter(value: string): Delimiter | undefined {
  return delimiters.find(({ open, close }) => value.startsWith(open) && value.endsWith(close) && value.length > open.length + close.length)
}

function stripNestedWrappers(value: string): string {
  let inner = value.trim()
  const outer = enclosingDelimiter(inner)
  if (!outer) return inner
  inner = inner.slice(outer.open.length, -outer.close.length).trim()
  while (enclosingDelimiter(inner)) {
    const nested = enclosingDelimiter(inner)!
    inner = inner.slice(nested.open.length, -nested.close.length).trim()
  }
  return `${outer.open}${inner}${outer.close}`
}

function isRawMath(value: string): boolean {
  const text = value.trim()
  if (!text || /[\u00c0-\u024f]/i.test(text)) return false
  if (!/[\\^_={}<>≤≥±×÷√∑∫]/.test(text)) return false
  if (!/\\[A-Za-z]+/.test(text) && /[A-Za-z]{3,}\s+[A-Za-z]{3,}/.test(text)) return false
  return /^[\s\p{L}\p{N}\\{}()[\]^_.,=+*/<>≤≥±×÷√∑∫|:'-]+$/u.test(text)
}

function readBalanced(value: string, start: number, opening: string, closing: string): number {
  if (value[start] !== opening) return start
  let depth = 0
  for (let i = start; i < value.length; i += 1) {
    if (value[i] === opening) depth += 1
    if (value[i] === closing && --depth === 0) return i + 1
  }
  return value.length
}

function wrapRawCommands(text: string): string {
  const command = /\\(?:d?frac|tfrac|sqrt|sum|prod|int|lim|sin|cos|tan|log|ln|alpha|beta|gamma|theta|pi|infty|cdot|times|leq|geq|neq|approx|to|rightarrow|overline|vec|mathrm|mathbf|mathbb|text)\b/g
  const spans: { start: number; end: number }[] = []
  for (const match of text.matchAll(command)) {
    const start = match.index ?? 0
    let end = start + match[0].length
    let args = 0
    while (end < text.length && args < 2) {
      let cursor = end
      while (/\s/.test(text[cursor] ?? '') && cursor < text.length) cursor += 1
      if (text[cursor] === '[') { cursor = readBalanced(text, cursor, '[', ']'); end = cursor; continue }
      if (text[cursor] === '{') { end = readBalanced(text, cursor, '{', '}'); args += 1; continue }
      if ((text[cursor] === '^' || text[cursor] === '_') && cursor + 1 < text.length) {
        end = text[cursor + 1] === '{' ? readBalanced(text, cursor + 1, '{', '}') : cursor + 2
        continue
      }
      break
    }
    spans.push({ start, end })
  }
  let result = ''
  let cursor = 0
  for (const span of spans) {
    if (span.start < cursor) continue
    result += text.slice(cursor, span.start) + `\\(${text.slice(span.start, span.end)}\\)`
    cursor = span.end
  }
  return result + text.slice(cursor)
}

/** Normalize Student formula payloads without wrapping existing or mixed delimiters. */
export function normalizeStudentMath(value: string | null | undefined, display = false): string {
  if (!value) return ''
  const text = value.trim()
  if (!text) return ''
  const pieces = text.split(DELIMITED_MATH)
  if (pieces.length > 1) {
    return pieces.map((piece, index) => index % 2 === 1 ? stripNestedWrappers(piece) : wrapRawCommands(piece)).join('')
  }
  if (isRawMath(text)) {
    const inner = text
    return display ? `\\[${inner}\\]` : `\\(${inner}\\)`
  }
  return wrapRawCommands(text)
}

/** Normalize a value whose structured-content contract is LaTeX, including \text{Vietnamese}. */
export function normalizeStudentFormula(value: string | null | undefined, display = true): string {
  if (!value) return ''
  const text = value.trim()
  if (!text) return ''
  if (enclosingDelimiter(text)) return stripNestedWrappers(text)
  return display ? `\\[${text}\\]` : `\\(${text}\\)`
}
