import { useEffect, useRef, useState, type FormEvent } from 'react'
import MathRenderer from '../content/MathRenderer'
import ContentMarkdownPreview from '../content/ContentMarkdownPreview'
import { normalizeStudentFormula, normalizeStudentMath } from './studentMath'
import { createConversation, getLesson, sendAiMessage, type AiMessage, type Lesson } from './studentApi'
import type { StudentView } from './StudentShell'
import { errorText } from './studentShared'
import './context-ai.css'

type Choice = { key: string; label: string; preview: string; formula: boolean; blockId?: string; section?: string; questionId?: string }
function preview(value: unknown): string {
  if (typeof value === 'string') return value
  if (!value || typeof value !== 'object') return ''
  const item = value as Record<string, unknown>
  if (typeof item.latex === 'string') return item.latex
  return [item.title, item.name, item.term, item.content, item.prompt].filter((v): v is string => typeof v === 'string').join(' ')
}

function contextTitle(snapshot: string): string {
  try { const context: unknown = JSON.parse(snapshot); if (context && typeof context === 'object' && 'lessonTitle' in context && typeof context.lessonTitle === 'string') return `Bài học: ${context.lessonTitle}` } catch { /* Older messages may not contain a JSON snapshot. */ }
  return ''
}

export function ContextAwareAiPopup({ view, routeKey }: { view: StudentView; routeKey: string }) {
  const lessonId = view === 'learn' ? new URLSearchParams(routeKey.split('?')[1] ?? '').get('lessonId') : null
  const [lesson, setLesson] = useState<Lesson | null>(null)
  const [group, setGroup] = useState<string | null>(null)
  const [question, setQuestion] = useState<{ id: string; prompt: string } | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [open, setOpen] = useState(false)
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [messages, setMessages] = useState<AiMessage[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const lock = useRef(false)
  const launchRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const controller = new AbortController()
    setLesson(null); setQuestion(null); setSelected([]); setGroup(null)
    if (lessonId) {
      void getLesson(lessonId, controller.signal).then(setLesson).catch(() => {})
    }
    return () => controller.abort()
  }, [lessonId])
  useEffect(() => {
    const handle = (event: Event) => {
      const detail = (event as CustomEvent<{ lessonId: string; group: string; question?: { id: string; prompt: string }; updateOnly?: boolean }>).detail
      if (view !== 'learn' || detail.lessonId !== lessonId) return
      if (detail.updateOnly) { if (group === 'question') setQuestion(detail.question ?? null); return }
      setGroup(detail.group); setQuestion(detail.question ?? null); setSelected([]); setOpen(true)
    }
    window.addEventListener('student-ai-reference', handle)
    return () => window.removeEventListener('student-ai-reference', handle)
  }, [lessonId, view, group])
  useEffect(() => { if (open) inputRef.current?.focus() }, [open])
  useEffect(() => { const key = (event: KeyboardEvent) => { if (event.key === 'Escape' && open) { setOpen(false); requestAnimationFrame(() => launchRef.current?.focus()) } }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key) }, [open])

  const groups: Record<string, Choice[]> = lesson ? {
    introduction: lesson.introduction ? [{ key: 'introduction:0', section: 'introduction:0', label: 'Giới thiệu', preview: lesson.introduction, formula: false }] : [],
    objectives: lesson.objectives.map((value, index) => ({ key: `objective:${index}`, section: `objective:${index}`, label: value, preview: value, formula: false })),
    definitions: lesson.definitions.map((value, index) => ({ key: `definition:${index}`, section: `definition:${index}`, label: preview(value).slice(0, 90) || `Mục ${index + 1}`, preview: preview(value), formula: false })),
    formulas: lesson.formulas.map((value, index) => ({ key: `formula:${index}`, section: `formula:${index}`, label: preview(value).slice(0, 90) || `Mục ${index + 1}`, preview: preview(value), formula: true })),
    examples: lesson.examples.map((value, index) => ({ key: `example:${index}`, section: `example:${index}`, label: preview(value).slice(0, 90) || `Mục ${index + 1}`, preview: preview(value), formula: false })),
    notes: lesson.importantNotes.map((value, index) => ({ key: `note:${index}`, section: `note:${index}`, label: preview(value).slice(0, 90) || `Mục ${index + 1}`, preview: preview(value), formula: false })),
    summary: lesson.summaryPoints.map((value, index) => ({ key: `summary:${index}`, section: `summary:${index}`, label: preview(value).slice(0, 90) || `Mục ${index + 1}`, preview: preview(value), formula: false })),
    ...Object.fromEntries(['text', 'markdown', 'formula', 'example', 'exercise', 'summary'].map(type => [`block-${type}`, lesson.contentBlocks.filter(block => block.blockType.toLowerCase() === type).map(block => ({ key: `block:${block.id}`, blockId: block.id, label: preview(block.payload).slice(0, 90) || type, preview: preview(block.payload), formula: type === 'formula' }))])),
    question: question ? [{ key: `question:${question.id}`, questionId: question.id, label: 'Câu hỏi hiện tại', preview: question.prompt, formula: false }] : []
  } : {}
  const titles: Record<string, string> = { introduction: 'Giới thiệu', objectives: 'Mục tiêu học tập', definitions: 'Kiến thức trọng tâm', formulas: 'Công thức', examples: 'Ví dụ minh họa', notes: 'Lưu ý', summary: 'Tổng kết', question: 'Kiểm tra nhanh', 'block-text': 'Nội dung', 'block-markdown': 'Nội dung', 'block-formula': 'Công thức', 'block-example': 'Ví dụ minh họa', 'block-exercise': 'Bài tập vận dụng', 'block-summary': 'Tổng kết' }
  const choices = group ? groups[group] ?? [] : []
  const effectiveSelected = choices.length === 1 ? choices : choices.filter(choice => selected.includes(choice.key))

  async function send(text: string) {
    const message = text.trim()
    if (!message || lock.current) return
    lock.current = true; setBusy(true); setError('')
    const selectedItems = effectiveSelected
    const snapshot = { pageType: view, contentBlockIds: selectedItems.flatMap(c => c.blockId ? [c.blockId] : []), sections: selectedItems.flatMap(c => c.section ? [c.section] : []), questionId: selectedItems.find(c => c.questionId)?.questionId }
    const snapshotLesson = lessonId
    try {
      let id = conversationId
      if (!id) { const conversation = await createConversation(message.slice(0, 60)); id = conversation.id; setConversationId(id) }
      const result = await sendAiMessage(id, message, snapshotLesson, undefined, snapshot)
      setMessages(current => [...current, result.userMessage, result.assistantMessage]); setDraft('')
    } catch (e) { setError(errorText(e)) } finally { lock.current = false; setBusy(false) }
  }
  const visible = view === 'overview' || view === 'learn' || view === 'path' || (view === 'practice' && !new URLSearchParams(routeKey.split('?')[1] ?? '').get('sessionId'))
  if (!visible) return null
  return <div className="context-ai-root">
    {!open ? <button ref={launchRef} type="button" className="context-ai-launch" onClick={() => setOpen(true)}>Hỏi AI</button> : <section className="context-ai-popup" role="dialog" aria-label="Gia sư AI">
      <header><strong>Gia sư AI</strong><button type="button" onClick={() => setOpen(false)}>Thu nhỏ</button></header>
      <div className="context-ai-content"><p>Đang tham chiếu: <strong>{lesson?.title ?? (lessonId ? 'Đang tải bài học…' : 'Toán 12')}</strong></p><p>Bạn muốn tôi giải đáp phần nào?</p>
        {group ? <p><strong>{titles[group]}</strong> <button type="button" onClick={() => { setGroup(null); setSelected([]) }}>Đổi nội dung</button></p> : Object.entries(groups).filter(([, items]) => items.length > 0).map(([key]) => <button type="button" key={key} onClick={() => { setGroup(key); setSelected([]) }}>{titles[key]}</button>)}
        {choices.length > 1 && choices.map(choice => <label key={choice.key} className="context-ai-choice"><input type="checkbox" checked={selected.includes(choice.key)} onChange={() => setSelected(current => current.includes(choice.key) ? current.filter(k => k !== choice.key) : [...current, choice.key])} /><span>{choice.formula ? <MathRenderer content={normalizeStudentFormula(choice.preview, true)} /> : choice.label}</span></label>)}
        {effectiveSelected.map(choice => <div className="context-ai-preview" key={choice.key}>{choice.formula ? <MathRenderer content={normalizeStudentFormula(choice.preview, true)} /> : <MathRenderer content={normalizeStudentMath(choice.preview)} />}</div>)}
        <div aria-live="polite">{messages.map(message => <article key={message.id} className="context-ai-message"><strong>{message.role === 'user' ? 'Bạn' : 'Gia sư AI'}</strong>{message.learningContextSnapshotJson && <small className="context-ai-message-context">{contextTitle(message.learningContextSnapshotJson)}</small>}<ContentMarkdownPreview content={message.content} /></article>)}{busy && <p>Đang xử lý…</p>}{error && <p role="alert">{error}</p>}</div>
        <div className="context-ai-suggestions">{['Giải thích dễ hiểu', 'Tại sao lại như vậy?', 'Cho ví dụ tương tự'].map(text => <button type="button" key={text} disabled={busy || Boolean(lessonId && !lesson)} onClick={() => void send(text)}>{text}</button>)}</div>
      </div><form onSubmit={(event: FormEvent) => { event.preventDefault(); void send(draft) }}><textarea ref={inputRef} aria-label="Câu hỏi" value={draft} maxLength={2000} onChange={event => setDraft(event.target.value)} /><button type="submit" disabled={busy || !draft.trim() || Boolean(lessonId && !lesson)}>Gửi</button></form>
    </section>}
  </div>
}
