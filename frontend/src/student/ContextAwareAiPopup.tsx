import { useEffect, useRef, useState, type FormEvent } from 'react'
import MathRenderer from '../content/MathRenderer'
import ContentMarkdownPreview from '../content/ContentMarkdownPreview'
import { normalizeStudentFormula, normalizeStudentMath } from './studentMath'
import { createConversation, getLesson, getLessonQuestions, sendAiMessage, type AiMessage, type Lesson } from './studentApi'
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

export function ContextAwareAiPopup({ view, routeKey, navigate }: { view: StudentView; routeKey: string; navigate: (view: StudentView) => void }) {
  const lessonId = view === 'learn' ? new URLSearchParams(routeKey.split('?')[1] ?? '').get('lessonId') : null
  const [lesson, setLesson] = useState<Lesson | null>(null)
  const [questions, setQuestions] = useState<{ id: string; prompt: string }[]>([])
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
    setLesson(null); setQuestions([]); setSelected([])
    if (lessonId) {
      void getLesson(lessonId, controller.signal).then(setLesson).catch(() => {})
      void getLessonQuestions(lessonId, controller.signal).then(setQuestions).catch(() => {})
    }
    return () => controller.abort()
  }, [lessonId])
  useEffect(() => { if (open) inputRef.current?.focus() }, [open])
  useEffect(() => { const key = (event: KeyboardEvent) => { if (event.key === 'Escape' && open) { setOpen(false); requestAnimationFrame(() => launchRef.current?.focus()) } }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key) }, [open])

  const choices: Choice[] = lesson ? [
    ...lesson.contentBlocks.filter(block => ['text', 'markdown', 'formula', 'example', 'exercise', 'summary'].includes(block.blockType)).map((block, index) => ({ key: `block:${block.id}`, blockId: block.id, label: `${block.blockType === 'formula' ? 'Công thức' : block.blockType === 'example' ? 'Ví dụ' : block.blockType === 'exercise' ? 'Bài tập' : 'Lý thuyết'} ${index + 1}`, preview: preview(block.payload), formula: block.blockType === 'formula' })),
    ...(['definitions', 'formulas', 'examples'] as const).flatMap((kind) => lesson[kind].map((value, index) => ({ key: `${kind}:${index}`, section: `${kind === 'definitions' ? 'definition' : kind === 'formulas' ? 'formula' : 'example'}:${index}`, label: `${kind === 'definitions' ? 'Lý thuyết' : kind === 'formulas' ? 'Công thức' : 'Ví dụ'} ${index + 1}`, preview: preview(value), formula: kind === 'formulas' }))),
    ...questions.map((q, index) => ({ key: `question:${q.id}`, questionId: q.id, label: `Câu hỏi ${index + 1}`, preview: q.prompt, formula: false }))
  ] : []

  async function send(text: string) {
    const message = text.trim()
    if (!message || lock.current) return
    lock.current = true; setBusy(true); setError('')
    const selectedItems = choices.filter(choice => selected.includes(choice.key))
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
      <header><strong>Gia sư AI</strong><div><button type="button" onClick={() => setOpen(false)}>Thu nhỏ</button><button type="button" onClick={() => setOpen(false)}>Đóng</button></div></header>
      <div className="context-ai-content"><p>Đang tham chiếu: <strong>{lesson?.title ?? (lessonId ? 'Đang tải bài học…' : 'Toán 12')}</strong></p><p>Bạn muốn tôi giải đáp phần nào?</p>
        {choices.map(choice => <label key={choice.key} className="context-ai-choice"><input type="checkbox" checked={selected.includes(choice.key)} onChange={() => setSelected(current => current.includes(choice.key) ? current.filter(k => k !== choice.key) : [...current.filter(k => !choice.questionId || !k.startsWith('question:')), choice.key])} /><span>{choice.label}</span></label>)}
        {choices.filter(choice => selected.includes(choice.key)).map(choice => <div className="context-ai-preview" key={choice.key}><strong>{choice.label}</strong>{choice.formula ? <MathRenderer content={normalizeStudentFormula(choice.preview, true)} /> : <MathRenderer content={normalizeStudentMath(choice.preview)} />}</div>)}
        <div className="context-ai-suggestions">{['Giải thích dễ hiểu', 'Tại sao lại như vậy?', 'Cho ví dụ tương tự'].map(text => <button type="button" key={text} disabled={busy || Boolean(lessonId && !lesson)} onClick={() => void send(text)}>{text}</button>)}</div>
        <div aria-live="polite">{messages.map(message => <article key={message.id} className="context-ai-message"><strong>{message.role === 'user' ? 'Bạn' : 'Gia sư AI'}</strong>{message.learningContextSnapshotJson && <small className="context-ai-message-context">{contextTitle(message.learningContextSnapshotJson)}</small>}<ContentMarkdownPreview content={message.content} /></article>)}{busy && <p>Đang xử lý…</p>}{error && <p role="alert">{error}</p>}</div>
      </div><form onSubmit={(event: FormEvent) => { event.preventDefault(); void send(draft) }}><textarea ref={inputRef} aria-label="Câu hỏi" value={draft} maxLength={2000} onChange={event => setDraft(event.target.value)} /><button type="submit" disabled={busy || !draft.trim() || Boolean(lessonId && !lesson)}>Gửi</button><button type="button" onClick={() => navigate('ai-tutor')}>Mở Gia sư AI</button></form>
    </section>}
  </div>
}
