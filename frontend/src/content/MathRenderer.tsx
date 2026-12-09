import { memo, useMemo } from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'

type Segment =
  | { kind: 'text'; value: string }
  | { kind: 'math'; value: string; display: boolean }

const MATH_PATTERN = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\$[^$\n]+?\$|\\\([\s\S]+?\\\))/g

export function parseMathSegments(input: string): Segment[] {
  if (!input) return []
  const segments: Segment[] = []
  let lastIndex = 0
  for (const match of input.matchAll(MATH_PATTERN)) {
    const index = match.index ?? 0
    if (index > lastIndex) {
      segments.push({ kind: 'text', value: input.slice(lastIndex, index) })
    }
    const raw = match[0]
    if (raw.startsWith('$$') && raw.endsWith('$$')) {
      segments.push({ kind: 'math', value: raw.slice(2, -2).trim(), display: true })
    } else if (raw.startsWith('\\[') && raw.endsWith('\\]')) {
      segments.push({ kind: 'math', value: raw.slice(2, -2).trim(), display: true })
    } else if (raw.startsWith('\\(') && raw.endsWith('\\)')) {
      segments.push({ kind: 'math', value: raw.slice(2, -2).trim(), display: false })
    } else {
      segments.push({ kind: 'math', value: raw.slice(1, -1).trim(), display: false })
    }
    lastIndex = index + raw.length
  }
  if (lastIndex < input.length) {
    segments.push({ kind: 'text', value: input.slice(lastIndex) })
  }
  return segments
}

function MathRenderer({
  content,
  className = '',
  inline = false,
}: {
  content: string | null | undefined
  className?: string
  inline?: boolean
}) {
  const segments = useMemo(() => (content ? parseMathSegments(content) : []), [content])
  if (!content) return null
  const Tag = inline ? 'span' : 'div'

  return (
    <Tag className={`math-renderer ${className}`}>
      {segments.map((seg, idx) => {
        if (seg.kind === 'text') {
          return <span key={idx}>{seg.value}</span>
        }
        try {
          const html = katex.renderToString(seg.value, {
            displayMode: seg.display,
            throwOnError: true,
            strict: 'ignore',
          })
          return seg.display ? (
            <span
              key={idx}
              className="math-block"
              style={{ display: 'block' }}
              dangerouslySetInnerHTML={{ __html: html }}
            />
          ) : (
            <span
              key={idx}
              className="math-inline"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          )
        } catch {
          return (
            <span key={idx} className="math-error" title="Công thức LaTeX chưa hợp lệ">
              {seg.display ? `$$${seg.value}$$` : `$${seg.value}$`}
            </span>
          )
        }
      })}
    </Tag>
  )
}

export default memo(MathRenderer)
