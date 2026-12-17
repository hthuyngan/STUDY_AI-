import { useCallback, useEffect, useRef, useState } from 'react'
import { Bookmark, Check, ChevronLeft, ChevronRight, Clock3 } from 'lucide-react'
import type { PracticeQuestion, PracticeSession } from './studentApi'
import { EmptyState, PageHeader, fmtDate } from './studentShared'
import MathRenderer from '../content/MathRenderer'
import MathEditor from '../content/MathEditor'

type Props = {
  session: PracticeSession
  answers: Record<string, string>
  markedQuestionIds: string[]
  busy: boolean
  error: string
  onAnswer: (id: string, value: string) => void
  onQuestionTime: (id: string, totalMs: number) => Promise<void>
  onToggleReview: (id: string) => void
  onSubmit: () => void | Promise<void>
}

const formatTime = (seconds: number) => `${Math.floor(seconds / 3600).toString().padStart(2, '0')}:${Math.floor(seconds / 60 % 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`

export default function PracticeTimerView({ session, answers, markedQuestionIds, busy, error, onAnswer, onQuestionTime, onToggleReview, onSubmit }: Props) {
  const [index, setIndex] = useState(0)
  const [now, setNow] = useState(Date.now())
  const [submitting, setSubmitting] = useState(false)
  const [activeMs, setActiveMs] = useState(() => Object.values(session.questionTimeSpentMs ?? {}).reduce((sum, value) => sum + Math.max(0, value || 0), 0))
  const totals = useRef({ ...(session.questionTimeSpentMs ?? {}) })
  const acknowledged = useRef({ ...(session.questionTimeSpentMs ?? {}) })
  const syncing = useRef(new Map<string, Promise<boolean>>())
  const currentIndex = useRef(index)
  const captureRef = useRef<() => void>(() => {})
  const submitActionRef = useRef<() => void>(() => {})
  const submittingRef = useRef(false)
  const syncRef = useRef(onQuestionTime)
  currentIndex.current = index
  syncRef.current = onQuestionTime
  const question = session.questions[index]
  const countdown = session.expiresAt ? Math.max(0, Math.ceil((Date.parse(session.expiresAt) - now) / 1000)) : null

  const flush = useCallback(async () => {
    captureRef.current()
    const syncUntilCurrent = async (id: string) => {
      while ((totals.current[id] ?? 0) > (acknowledged.current[id] ?? 0)) {
        let pending = syncing.current.get(id)
        if (!pending) {
          const total = totals.current[id]
          pending = (async () => {
            try {
              await syncRef.current(id, total)
              acknowledged.current[id] = Math.max(acknowledged.current[id] ?? 0, total)
              return true
            } catch {
              // Keep the cumulative value pending. The next checkpoint retries safely.
              return false
            } finally {
              if (syncing.current.get(id) === pending) syncing.current.delete(id)
            }
          })()
          syncing.current.set(id, pending)
        }
        if (!await pending) return
      }
    }
    await Promise.all(Object.keys(totals.current).map(syncUntilCurrent))
  }, [])

  const submit = async () => {
    if (submittingRef.current || busy) return
    submittingRef.current = true
    setSubmitting(true)
    try {
      await flush()
      await onSubmit()
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }
  submitActionRef.current = () => { void submit() }

  useEffect(() => {
    if (session.status !== 'in_progress' || busy || submitting) return
    let lastTick = performance.now()
    const tick = () => {
      const current = performance.now()
      const delta = Math.max(0, Math.min(5000, current - lastTick))
      lastTick = current
      setNow(Date.now())
      if (document.visibilityState !== 'visible' || !question || submittingRef.current) return
      const id = session.questions[currentIndex.current]?.id
      if (!id) return
      totals.current[id] = (totals.current[id] ?? 0) + delta
      setActiveMs(value => value + delta)
      return id
    }
    captureRef.current = tick
    const timer = window.setInterval(() => {
      const id = tick()
      if (id && totals.current[id] - (acknowledged.current[id] ?? 0) >= 5000) void flush()
    }, 1000)
    const visibility = () => { if (document.visibilityState !== 'visible') void flush(); lastTick = performance.now() }
    const pageHide = () => { void flush() }
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', pageHide)
    return () => {
      window.clearInterval(timer)
      const shouldFlushActiveTime = !busy && !submitting && !submittingRef.current
      if (shouldFlushActiveTime) tick()
      captureRef.current = () => {}
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('pagehide', pageHide)
      if (shouldFlushActiveTime) void flush()
    }
  }, [session.status, session.questions, question, busy, submitting, flush])

  useEffect(() => {
    if (countdown === 0) submitActionRef.current()
  }, [countdown])
  const elapsedSeconds = Math.floor(activeMs / 1000)

  return <div className="student-page">
    <PageHeader title={session.title || (session.mode === 'exam' ? 'Bài làm đang diễn ra' : 'Phiên luyện tập')}
      description={`${session.sourceLabel ? `${session.sourceLabel} · ` : ''}${session.questionCount} câu · Bắt đầu ${fmtDate(session.startedAt)}`}
      action={<span className={`student-timer ${countdown !== null && countdown < 300 ? 'urgent' : ''}`} aria-label={countdown !== null ? 'Thời gian còn lại' : 'Thời gian luyện tập'}><Clock3 size={16} />{formatTime(countdown ?? elapsedSeconds)}</span>} />
    {error && <div className="student-inline-error" role="alert">{error}</div>}
    <div className="student-practice-workspace">
      <div className="student-exam-clock" role="timer" aria-live="off"><Clock3 size={16} />{countdown !== null ? 'Thời gian còn lại' : 'Thời gian luyện tập'} <strong>{formatTime(countdown ?? elapsedSeconds)}</strong></div>
      <aside className="student-surface student-question-nav"><h2>Câu hỏi</h2><div>{session.questions.map((item, i) => <button type="button" key={item.id} className={`${i === index ? 'current' : ''} ${answers[item.id] ? 'answered' : ''} ${markedQuestionIds.includes(item.id) ? 'marked' : ''}`} onClick={() => { void flush(); setIndex(i) }} aria-label={`Câu ${i + 1}${answers[item.id] ? ', đã trả lời' : ', chưa trả lời'}${markedQuestionIds.includes(item.id) ? ', cần xem lại' : ''}`}>{i + 1}</button>)}</div><p>{Object.keys(answers).filter(id => session.questions.some(q => q.id === id) && answers[id]).length} / {session.questionCount} câu đã trả lời</p></aside>
      <section className="student-surface student-question-area">{question ? <><div className="student-question-meta"><span>Câu {index + 1} / {session.questionCount}</span><span>{question.topic || question.difficulty}</span></div><div className="student-question-prompt"><MathRenderer content={question.prompt} />{question.imageUrl && <img src={question.imageUrl} alt="Hình minh họa câu hỏi" />}</div><button className={`cm-btn cm-btn-sm ${markedQuestionIds.includes(question.id) ? 'student-review-marked' : ''}`} onClick={() => onToggleReview(question.id)}><Bookmark size={14} />{markedQuestionIds.includes(question.id) ? 'Bỏ đánh dấu xem lại' : 'Đánh dấu xem lại'}</button><PracticeAnswer question={question} value={answers[question.id] ?? ''} onChange={value => onAnswer(question.id, value)} /><div className="student-question-footer"><button className="cm-btn" disabled={index === 0} onClick={() => { void flush(); setIndex(i => Math.max(0, i - 1)) }}><ChevronLeft size={15} /> Câu trước</button><span>{index + 1} / {session.questionCount}</span>{index < session.questions.length - 1 ? <button className="cm-btn" onClick={() => { void flush(); setIndex(i => i + 1) }}>Câu tiếp <ChevronRight size={15} /></button> : <button className="cm-btn cm-btn-primary" disabled={busy} onClick={() => void submit()}>{busy ? 'Đang nộp…' : 'Nộp bài'} <Check size={15} /></button>}</div></> : <EmptyState title="Phiên không có câu hỏi" description="Phiên này không trả về câu hỏi nào." />}</section>
    </div>
    {session.questions.length > 0 && index < session.questions.length - 1 && <div className="student-submit-row"><button className="cm-btn cm-btn-primary" disabled={busy} onClick={() => void submit()}>{busy ? 'Đang nộp…' : 'Nộp bài'} <Check size={15} /></button></div>}
  </div>
}

function PracticeAnswer({ question, value, onChange }: { question: PracticeQuestion; value: string; onChange: (value: string) => void }) {
  const options = question.options ?? []
  if (/true[-_]false[-_]group/i.test(question.type) && options.length) {
    const answers = value.split(',')
    return <div className="student-answer-options student-true-false-options">{options.map((statement, index) => <div className="student-true-false-row" key={index}><span>{String.fromCharCode(97 + index)}.</span><MathRenderer content={statement} /><div><button type="button" className={answers[index] === 'true' ? 'selected' : ''} onClick={() => { const next = options.map((_, i) => answers[i] ?? ''); next[index] = 'true'; onChange(next.join(',')) }}>Đúng</button><button type="button" className={answers[index] === 'false' ? 'selected' : ''} onClick={() => { const next = options.map((_, i) => answers[i] ?? ''); next[index] = 'false'; onChange(next.join(',')) }}>Sai</button></div></div>)}</div>
  }
  if (/essay/i.test(question.type)) return <div className="student-essay-answer"><MathEditor label="Bài làm tự luận (hỗ trợ công thức LaTeX)" rows={6} value={value} onChange={onChange} placeholder="Nhập lời giải tự luận và chèn công thức toán…" /></div>
  if (options.length && !/short|text|essay/i.test(question.type)) return <div className="student-answer-options">{options.map((option, index) => <button key={index} type="button" className={value === option ? 'selected' : ''} onClick={() => onChange(option)}><span>{String.fromCharCode(65 + index)}</span><MathRenderer content={option} /></button>)}</div>
  return <label className="student-answer-field">Câu trả lời<input value={value} onChange={event => onChange(event.target.value)} placeholder="Nhập đáp án của bạn" /></label>
}
