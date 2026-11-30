import MathRenderer from './MathRenderer'
import type { ReactElement } from 'react'

function inlineParts(text: string, keyPrefix: string) {
  const parts = text.split(/(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\$[^$\n]+?\$|\\\([\s\S]+?\\\)|\*\*[^*]+\*\*|`[^`]+`)/g)
  return parts.map((part, index) => {
    const key = `${keyPrefix}-${index}`
    if (/^(\$\$[\s\S]+\$\$|\\\[[\s\S]+\\\]|\$[^$\n]+\$|\\\([\s\S]+\\\))$/.test(part)) return <MathRenderer key={key} content={part} inline />
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={key}>{part.slice(2, -2)}</strong>
    if (part.startsWith('`') && part.endsWith('`')) return <code key={key}>{part.slice(1, -1)}</code>
    return part
  })
}

export default function ContentMarkdownPreview({ content }: { content: string }) {
  const lines = content.replace(/\r\n?/g, '\n').split('\n')
  const blocks: ReactElement[] = []
  let list: string[] = []
  const flushList = () => {
    if (!list.length) return
    blocks.push(<ul key={`list-${blocks.length}`}>{list.map((item, index) => <li key={index}>{inlineParts(item, `li-${blocks.length}-${index}`)}</li>)}</ul>)
    list = []
  }

  lines.forEach((line, index) => {
    const heading = /^(#{1,6})\s+(.+)$/.exec(line)
    const bullet = /^\s*[-*+]\s+(.+)$/.exec(line)
    if (bullet) {
      list.push(bullet[1])
      return
    }
    flushList()
    if (!line.trim()) return
    if (heading) {
      const Heading = `h${heading[1].length}` as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
      blocks.push(<Heading key={`heading-${index}`}>{inlineParts(heading[2], `heading-${index}`)}</Heading>)
    } else {
      blocks.push(<p key={`paragraph-${index}`}>{inlineParts(line, `paragraph-${index}`)}</p>)
    }
  })
  flushList()
  return <div className="content-markdown-preview">{blocks}</div>
}
