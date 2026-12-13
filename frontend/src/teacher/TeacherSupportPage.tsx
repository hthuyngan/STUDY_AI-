import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, ChevronLeft, ChevronRight, MessageCircle, Send } from 'lucide-react'
import { getMySupportTicketDetail, listMySupportTickets, replyToMySupportTicket, type SupportTicketDetail, type SupportTicketSummary } from '../api'
import SupportRequestForm from '../SupportRequestForm'
import { teacherStatusClass, teacherStatusLabel } from './teacherStatus'
import { useTeacherModalLock } from './useTeacherModalLock'

const dateTime = (value: string) => Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'
const ticketCategory = (value: string) => ({ ACCOUNT: 'Tài khoản', TECHNICAL: 'Kỹ thuật', AI_TUTOR: 'Trợ lý AI', LEARNING_CONTENT: 'Nội dung học tập', SUBSCRIPTION: 'Gói dịch vụ', OTHER: 'Khác' }[value.toUpperCase()] ?? value)

export default function TeacherSupportPage({ userEmail }: { userEmail: string }) {
  const [tickets, setTickets] = useState<SupportTicketSummary[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<SupportTicketDetail | null>(null)
  const [reply, setReply] = useState('')
  const [detailLoading, setDetailLoading] = useState(false)
  const [pending, setPending] = useState(false)
  const [reload, setReload] = useState(0)
  const detailController = useRef<AbortController | null>(null)
  const detailSequence = useRef(0)
  useTeacherModalLock(detailLoading || selected !== null, () => {
    if (pending) return
    detailController.current?.abort()
    detailSequence.current += 1
    setDetailLoading(false)
    setSelected(null)
  })
  const pageSize = 10

  const loadTickets = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const result = await listMySupportTickets({ page, pageSize }, signal ?? new AbortController().signal)
      setTickets(result.items)
      setTotal(result.total)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được yêu cầu hỗ trợ.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [page])

  useEffect(() => {
    const controller = new AbortController()
    void loadTickets(controller.signal)
    return () => controller.abort()
  }, [loadTickets, reload])

  useEffect(() => () => {
    detailController.current?.abort()
    detailSequence.current += 1
  }, [])

  const openTicket = async (ticketId: string) => {
    detailController.current?.abort()
    const controller = new AbortController()
    detailController.current = controller
    const sequence = ++detailSequence.current
    setSelected(null)
    setDetailLoading(true)
    setError(null)
    try {
      setSelected(await getMySupportTicketDetail(ticketId, controller.signal))
      setReply('')
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError') && sequence === detailSequence.current) {
        setError(err instanceof Error ? err.message : 'Không tải được nội dung yêu cầu.')
      }
    } finally {
      if (sequence === detailSequence.current) setDetailLoading(false)
    }
  }

  const sendReply = async () => {
    if (!selected || !reply.trim() || pending) return
    setPending(true)
    setError(null)
    try {
      const detail = await replyToMySupportTicket(selected.id, { body: reply.trim() })
      setSelected(detail)
      setReply('')
      setReload(value => value + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gửi phản hồi.')
    } finally {
      setPending(false)
    }
  }

  const pages = Math.max(1, Math.ceil(total / pageSize))
  return <div className="teacher-page teacher-support">
    <header className="cm-header"><div><h1>Hỗ trợ</h1><p>Gửi yêu cầu mới và theo dõi trao đổi với đội ngũ hỗ trợ.</p></div><button type="button" className="cm-btn" onClick={() => setReload(value => value + 1)} disabled={loading}>Làm mới</button></header>
    {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div><strong>Không thể hoàn tất thao tác</strong><div>{error}</div></div></div>}
    <div className="teacher-support-layout">
      <section className="cm-card teacher-support-form-panel"><h2 className="cm-card-title">Gửi yêu cầu hỗ trợ</h2><SupportRequestForm userEmail={userEmail} subjectPlaceholder="Nhập tiêu đề…" onSuccess={() => setReload(value => value + 1)} /></section>
      <section className="cm-card teacher-support-tickets"><div className="teacher-section-title"><h2>Yêu cầu của tôi</h2><span className="teacher-result-count">{loading ? 'Đang tải…' : `${total} yêu cầu`}</span></div>
        {loading ? <p className="content-inline-state">Đang tải yêu cầu hỗ trợ…</p> : tickets.length === 0 ? <div className="teacher-support-empty"><MessageCircle size={20} /><strong>Chưa có yêu cầu hỗ trợ</strong><p>Yêu cầu bạn gửi sẽ xuất hiện tại đây.</p></div> : <><div className="teacher-support-list">{tickets.map(ticket => <button type="button" className="teacher-support-ticket" key={ticket.id} onClick={() => void openTicket(ticket.id)}><div className="teacher-ticket-heading"><strong>{ticket.subject}</strong><span className={`cm-badge ${teacherStatusClass(ticket.status)}`}>{teacherStatusLabel(ticket.status)}</span></div><small>{ticket.ticketCode} · {ticketCategory(ticket.category)} · {dateTime(ticket.updatedAt)}</small></button>)}</div><div className="teacher-support-pagination"><span>{(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} / {total}</span><div className="cm-actions"><button type="button" className="cm-btn cm-btn-sm" aria-label="Trang trước" disabled={page <= 1} onClick={() => setPage(value => Math.max(1, value - 1))}><ChevronLeft size={15} /></button><span>{page} / {pages}</span><button type="button" className="cm-btn cm-btn-sm" aria-label="Trang tiếp" disabled={page >= pages} onClick={() => setPage(value => Math.min(pages, value + 1))}><ChevronRight size={15} /></button></div></div></>}
      </section>
    </div>
    {detailLoading && <div className="cm-modal-backdrop"><section className="cm-modal" role="status">Đang tải nội dung yêu cầu…</section></div>}
    {selected && <div className="cm-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !pending) setSelected(null) }}><section className="cm-modal teacher-ticket-modal" role="dialog" aria-modal="true" aria-labelledby="teacher-ticket-title"><div className="cm-modal-header"><div><h2 id="teacher-ticket-title">{selected.subject}</h2><p>{selected.ticketCode} · {ticketCategory(selected.category)}</p></div><button type="button" className="cm-btn cm-btn-sm" aria-label="Đóng" onClick={() => setSelected(null)}>×</button></div><div className="teacher-ticket-summary"><span className={`cm-badge ${teacherStatusClass(selected.status)}`}>{teacherStatusLabel(selected.status)}</span><span>Được cập nhật {dateTime(selected.updatedAt)}</span></div><div className="teacher-ticket-messages">{selected.messages.map(message => <article className={`teacher-ticket-message ${message.senderRole?.toLowerCase() === 'user' ? 'is-user' : ''}`} key={message.id}><strong>{message.senderRole?.toLowerCase() === 'user' ? 'Bạn' : message.senderName || 'Đội ngũ hỗ trợ'}</strong><p>{message.body}</p><time>{dateTime(message.createdAt)}</time></article>)}</div>{selected.status.toUpperCase() === 'CLOSED' ? <p className="content-inline-state">Yêu cầu đã đóng. Không thể gửi thêm tin nhắn.</p> : <div className="teacher-ticket-reply"><label htmlFor="teacher-ticket-reply">Phản hồi</label><textarea id="teacher-ticket-reply" className="cm-textarea" rows={3} maxLength={4000} value={reply} onChange={event => setReply(event.target.value)} /><div className="teacher-modal-actions"><button type="button" className="cm-btn" disabled={pending} onClick={() => setSelected(null)}>Đóng</button><button type="button" className="cm-btn cm-btn-primary" disabled={pending || !reply.trim()} onClick={() => void sendReply()}><Send size={14} />{pending ? 'Đang gửi…' : 'Gửi phản hồi'}</button></div></div>}</section></div>}
  </div>
}
