import { useMemo } from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'

const ALLOWED_TAGS = new Set([
  'H1', 'H2', 'H3', 'H4', 'P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'S',
  'CODE', 'PRE', 'BLOCKQUOTE', 'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY',
  'TR', 'TH', 'TD', 'A', 'IMG', 'SPAN', 'DIV', 'HR', 'SUB', 'SUP',
])

const MATH_REGEX = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\$[^$\n]+?\$|\\\([\s\S]+?\\\))/g

function isSafeUrl(url: string | null): string | null {
  if (!url) return null
  const trimmed = url.trim()
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.href
  } catch {
    return null
  }
  return null
}

function renderMathInText(text: string, doc: Document): DocumentFragment {
  const frag = doc.createDocumentFragment()
  let lastIndex = 0
  for (const match of text.matchAll(MATH_REGEX)) {
    const index = match.index ?? 0
    if (index > lastIndex) {
      frag.appendChild(doc.createTextNode(text.slice(lastIndex, index)))
    }
    const raw = match[0]
    const displayMode = (raw.startsWith('$$') && raw.endsWith('$$')) || (raw.startsWith('\\[') && raw.endsWith('\\]'))
    const latex = raw.slice(2, -2).trim()
    const plainLatex = raw.startsWith('$') && !raw.startsWith('$$') ? raw.slice(1, -1).trim() : latex

    const span = doc.createElement('span')
    span.className = displayMode ? 'math-block' : 'math-inline'
    if (displayMode) span.style.display = 'block'
    try {
      span.innerHTML = katex.renderToString(plainLatex, {
        displayMode,
        throwOnError: true,
        strict: 'ignore',
      })
    } catch {
      span.className = 'math-error'
      span.textContent = raw
    }
    frag.appendChild(span)
    lastIndex = index + raw.length
  }
  if (lastIndex < text.length) {
    frag.appendChild(doc.createTextNode(text.slice(lastIndex)))
  }
  return frag
}

function sanitizeNode(node: Node, doc: Document, renderMath: boolean): Node | null {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? ''
    if (!renderMath || !MATH_REGEX.test(text)) {
      return doc.createTextNode(text)
    }
    MATH_REGEX.lastIndex = 0
    return renderMathInText(text, doc)
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return null

  const el = node as Element
  const tag = el.tagName.toUpperCase()
  if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'FORM', 'NOSCRIPT'].includes(tag)) {
    return null
  }

  if (!ALLOWED_TAGS.has(tag)) {
    const frag = doc.createDocumentFragment()
    for (const child of Array.from(el.childNodes)) {
      const cleanChild = sanitizeNode(child, doc, renderMath)
      if (cleanChild) frag.appendChild(cleanChild)
    }
    return frag
  }

  const clean = doc.createElement(tag.toLowerCase())
  if (tag === 'A') {
    const safeHref = isSafeUrl(el.getAttribute('href'))
    if (safeHref) {
      clean.setAttribute('href', safeHref)
      clean.setAttribute('target', '_blank')
      clean.setAttribute('rel', 'noopener noreferrer')
    }
  } else if (tag === 'IMG') {
    const safeSrc = isSafeUrl(el.getAttribute('src'))
    if (!safeSrc) return null
    clean.setAttribute('src', safeSrc)
    const alt = el.getAttribute('alt') ?? 'Hình minh họa'
    clean.setAttribute('alt', alt)
  } else if (tag === 'TH' || tag === 'TD') {
    const colspan = el.getAttribute('colspan')
    const rowspan = el.getAttribute('rowspan')
    if (colspan && /^\d+$/.test(colspan)) clean.setAttribute('colspan', colspan)
    if (rowspan && /^\d+$/.test(rowspan)) clean.setAttribute('rowspan', rowspan)
  }

  const skipMathInside = tag === 'CODE' || tag === 'PRE'
  for (const child of Array.from(el.childNodes)) {
    const cleanChild = sanitizeNode(child, doc, renderMath && !skipMathInside)
    if (cleanChild) clean.appendChild(cleanChild)
  }
  return clean
}

export function sanitizeAndRenderMathHtml(html: string): string {
  if (!html) return ''
  const parser = new DOMParser()
  const parsed = parser.parseFromString(html, 'text/html')
  const container = parsed.createElement('div')
  for (const child of Array.from(parsed.body.childNodes)) {
    const clean = sanitizeNode(child, parsed, true)
    if (clean) container.appendChild(clean)
  }
  return container.innerHTML
}

export default function RichMathHtmlRenderer({
  html,
  className = '',
}: {
  html: string | null | undefined
  className?: string
}) {
  const renderedHtml = useMemo(() => (html ? sanitizeAndRenderMathHtml(html) : ''), [html])
  if (!renderedHtml) return null
  return <div className={`rich-math-html ${className}`} dangerouslySetInnerHTML={{ __html: renderedHtml }} />
}
