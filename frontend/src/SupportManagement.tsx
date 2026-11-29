import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, CircleAlert, LifeBuoy, RefreshCw, Send, X } from 'lucide-react'
import {
  ApiError,
  getSupportTicketDetail,
  listSupportTickets,
  listUsers,
  patchSupportTicket,
  replySupportTicket,
  type AdminUser,
  type SupportTicketDetail,
  type SupportTicketsResponse,
} from './api'

type Resource<T> = { kind: 'loading' } | { kind: 'error'; error: ApiError } | { kind: 'ready'; data: T }

const STATUS_LABELS: Record<string, string> = {
  OPEN: 'Mới mở',
  IN_PROGRESS: 'Đang xử lý',
  WAITING_FOR_USER: 'Chờ người dùng',
  RESOLVED: 'Đã giải quyết',
  CLOSED: 'Đã đóng',
}
const PRIORITY_LABELS: Record<string, string> = {
  LOW: 'Thấp',
  MEDIUM: 'Trung bình',
  HIGH: 'Cao',
  URGENT: 'Khẩn cấp',
}
const CATEGORY_LABELS: Record<string, string> = {
  ACCOUNT: 'Tài khoản',
  TECHNICAL: 'Kỹ thuật',
  AI_TUTOR: 'AI Tutor',
  LEARNING_CONTENT: 'Nội dung học',
  SUBSCRIPTION: 'Gói đăng ký',
  OTHER: 'Khác',
}

const fmtDate = (v: string) => {
  const parsed = Date.parse(v)
  return Number.isFinite(parsed)
    ? new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(parsed))
    : '—'
}

export default function SupportManagement() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [priority, setPriority] = useState('')
  const [category, setCategory] = useState('')
  const [assignedTo, setAssignedTo] = useState('')
  const [page, setPage] = useState(1)
  const [reload, setReload] = useState(0)
  const [assignees, setAssignees] = useState<AdminUser[]>([])

  const [list, setList] = useState<Resource<SupportTicketsResponse>>({ kind: 'loading' })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selectedIdRef = useRef<string | null>(null)
  selectedIdRef.current = selectedId
  const [detail, setDetail] = useState<Resource<SupportTicketDetail> | null>(null)

  const [replyBody, setReplyBody] = useState('')
  const [sending, setSending] = useState(false)
  const pendingMessageIdRef = useRef<{ ticketId: string; body: string; id: string } | null>(null)
  const [editStatus, setEditStatus] = useState('')
  const [editPriority, setEditPriority] = useState('')
  const [editCategory, setEditCategory] = useState('')
  const [editAssignedTo, setEditAssignedTo] = useState('')
  const [savingMeta, setSavingMeta] = useState(false)
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    listUsers({ role: 'admin', status: 'active', pageSize: 100 }, controller.signal)
      .then(res => { if (!controller.signal.aborted && Array.isArray(res?.items)) setAssignees(res.items) })
      .catch(() => {})
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort('timeout'), 10000)
    setList({ kind: 'loading' })
    listSupportTickets({ search, status, priority, category, assignedTo, page, pageSize: 15 }, controller.signal)
      .then(data => { if (!controller.signal.aborted) setList({ kind: 'ready', data }) })
      .catch(e => {
        if (!controller.signal.aborted || controller.signal.reason === 'timeout') {
          setList({ kind: 'error', error: e instanceof ApiError ? e : new ApiError(0, 'Kết nối quá thời gian chờ.') })
        }
      })
      .finally(() => window.clearTimeout(timeout))
    return () => { controller.abort(); window.clearTimeout(timeout) }
  }, [search, status, priority, category, assignedTo, page, reload])

  useEffect(() => {
    setReplyBody('')
    pendingMessageIdRef.current = null
    if (!selectedId) { setDetail(null); return }
    const controller = new AbortController()
    setDetail({ kind: 'loading' })
    getSupportTicketDetail(selectedId, controller.signal)
      .then(data => {
        if (controller.signal.aborted || selectedIdRef.current !== selectedId) return
        setDetail({ kind: 'ready', data })
        setEditStatus(data.status)
        setEditPriority(data.priority)
        setEditCategory(data.category)
        setEditAssignedTo(data.assignedToUserId ?? '')
      })
      .catch(e => {
        if (!controller.signal.aborted && selectedIdRef.current === selectedId) {
          setDetail({ kind: 'error', error: e instanceof ApiError ? e : new ApiError(0, 'Không tải được chi tiết ticket.') })
        }
      })
    return () => controller.abort()
  }, [selectedId])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 3500)
    return () => window.clearTimeout(t)
  }, [toast])

  const handleSaveMeta = async () => {
    const targetId = selectedId
    if (!targetId || savingMeta) return
    setSavingMeta(true)
    try {
      const updated = await patchSupportTicket(targetId, {
        status: editStatus,
        priority: editPriority,
        category: editCategory,
        assignedToUserId: editAssignedTo || null,
      })
      if (selectedIdRef.current === targetId) {
        setDetail({ kind: 'ready', data: updated })
        setEditAssignedTo(updated.assignedToUserId ?? '')
      }
      setReload(n => n + 1)
      setToast({ kind: 'success', text: 'Đã cập nhật thông tin ticket.' })
    } catch (e) {
      setToast({ kind: 'error', text: e instanceof ApiError ? e.message : 'Không thể cập nhật ticket.' })
    } finally {
      setSavingMeta(false)
    }
  }

  const handleSendReply = async () => {
    const targetId = selectedId
    const trimmed = replyBody.trim()
    if (!targetId || !trimmed || sending) return
    setSending(true)
    const cached = pendingMessageIdRef.current
    const clientMessageId = cached && cached.ticketId === targetId && cached.body === trimmed
      ? cached.id
      : (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`)
    pendingMessageIdRef.current = { ticketId: targetId, body: trimmed, id: clientMessageId }
    try {
      const updated = await replySupportTicket(targetId, { body: trimmed, clientMessageId })
      pendingMessageIdRef.current = null
      if (selectedIdRef.current === targetId) {
        setDetail({ kind: 'ready', data: updated })
        setReplyBody('')
      }
      setReload(n => n + 1)
      setToast({ kind: 'success', text: 'Đã gửi phản hồi cho người dùng.' })
    } catch (e) {
      setToast({ kind: 'error', text: e instanceof ApiError ? e.message : 'Gửi phản hồi thất bại.' })
    } finally {
      setSending(false)
    }
  }

  const resetFilters = () => { setSearch(''); setStatus(''); setPriority(''); setCategory(''); setAssignedTo(''); setPage(1) }
  const data = list.kind === 'ready' ? list.data : null
  const totalPages = data ? Math.max(1, Math.ceil(data.total / Math.max(1, data.pageSize))) : 1

  return (
    <div className="admin-page">
      {toast && (
        <div className={`um-toast ${toast.kind}`} role="status">
          {toast.kind === 'success' ? <CheckCircle2 size={16} /> : <CircleAlert size={16} />}
          <span>{toast.text}</span>
        </div>
      )}

      <div className="page-heading">
        <div>
          <div className="eyebrow">VẬN HÀNH HỖ TRỢ</div>
          <h1>Hỗ trợ</h1>
          <p>Tiếp nhận, phân loại và phản hồi yêu cầu hỗ trợ từ người dùng.</p>
        </div>
        <div className="page-actions">
          <button className="refresh-button" onClick={() => setReload(n => n + 1)} disabled={list.kind === 'loading'}>
            <RefreshCw size={16} className={list.kind === 'loading' ? 'spin' : ''} aria-hidden="true" />
            <span>Tải lại</span>
          </button>
        </div>
      </div>

      <div className="um-toolbar">
        <input
          className="um-search"
          type="search"
          placeholder="Tìm theo tiêu đề, mã ticket, người gửi…"
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1) }}
        />
        <select className="um-select" aria-label="Lọc trạng thái" value={status} onChange={e => { setStatus(e.target.value); setPage(1) }}>
          <option value="">Tất cả trạng thái</option>
          {Object.entries(STATUS_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
        <select className="um-select" aria-label="Lọc độ ưu tiên" value={priority} onChange={e => { setPriority(e.target.value); setPage(1) }}>
          <option value="">Tất cả ưu tiên</option>
          {Object.entries(PRIORITY_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
        <select className="um-select" aria-label="Lọc danh mục" value={category} onChange={e => { setCategory(e.target.value); setPage(1) }}>
          <option value="">Tất cả danh mục</option>
          {Object.entries(CATEGORY_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
        <select className="um-select" aria-label="Lọc người phụ trách" value={assignedTo} onChange={e => { setAssignedTo(e.target.value); setPage(1) }}>
          <option value="">Tất cả phụ trách</option>
          {assignees.map(u => <option key={u.id} value={u.id}>{u.displayName || u.email}</option>)}
        </select>
        {(search || status || priority || category || assignedTo) && (
          <button className="um-btn-secondary" onClick={resetFilters}>Đặt lại</button>
        )}
      </div>

      <section className="panel">
        {list.kind === 'loading' ? (
          <div className="loading-lines"><i className="skeleton" /><i className="skeleton" /><i className="skeleton" /></div>
        ) : list.kind === 'error' ? (
          <div className="error-banner" role="alert">
            <CircleAlert size={18} />
            <div style={{ flex: 1 }}><strong>Chưa tải được danh sách hỗ trợ</strong><p>{list.error.message}</p></div>
            <button className="um-btn-secondary" onClick={() => setReload(n => n + 1)}>Thử lại</button>
          </div>
        ) : !data?.items.length ? (
          <div className="empty">
            <span className="empty-icon"><LifeBuoy size={24} /></span>
            <h3>Không có yêu cầu hỗ trợ</h3>
            <p>Không tìm thấy ticket nào phù hợp với bộ lọc hiện tại.</p>
          </div>
        ) : (
          <>
            <div className="um-table-wrap">
              <table className="um-table">
                <thead>
                  <tr>
                    <th>Ticket</th>
                    <th>Người gửi</th>
                    <th>Chủ đề</th>
                    <th>Ưu tiên</th>
                    <th>Trạng thái</th>
                    <th>Phụ trách</th>
                    <th>Cập nhật</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map(t => (
                    <tr key={t.id} className="clickable" onClick={() => setSelectedId(t.id)}>
                      <td><strong>{t.ticketCode || t.id.slice(0, 8)}</strong></td>
                      <td>{t.userName || t.userEmail || '—'}</td>
                      <td>{t.subject}</td>
                      <td><span className="um-badge">{PRIORITY_LABELS[t.priority] || t.priority}</span></td>
                      <td><span className={`um-badge ${t.status === 'RESOLVED' || t.status === 'CLOSED' ? 'active' : ''}`}>{STATUS_LABELS[t.status] || t.status}</span></td>
                      <td>{t.assignedToName || 'Chưa gán'}</td>
                      <td>{fmtDate(t.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {totalPages > 1 && (
              <div className="um-pagination">
                <span>Trang {data.page} / {totalPages} ({data.total} ticket)</span>
                <div className="um-page-actions">
                  <button className="um-btn-secondary" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Trước</button>
                  <button className="um-btn-secondary" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Sau</button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {selectedId && (
        <div className="um-detail-backdrop" onClick={() => setSelectedId(null)}>
          <aside className="um-detail" aria-label="Chi tiết ticket hỗ trợ" onClick={e => e.stopPropagation()}>
            <header className="um-detail-head">
              <div>
                <span className="eyebrow">CHI TIẾT TICKET</span>
                <h2>{detail?.kind === 'ready' ? detail.data.subject : 'Đang tải…'}</h2>
              </div>
              <button className="icon-button" aria-label="Đóng" onClick={() => setSelectedId(null)}><X size={18} /></button>
            </header>
            <div className="um-detail-body">
              {detail?.kind === 'loading' && <div className="loading-lines"><i className="skeleton" /><i className="skeleton" /></div>}
              {detail?.kind === 'error' && (
                <div className="error-banner"><CircleAlert size={18} /><div><strong>Lỗi</strong><p>{detail.error.message}</p></div></div>
              )}
              {detail?.kind === 'ready' && (
                <>
                  <div className="kv-grid" style={{ marginBottom: 16 }}>
                    <div className="kv-item"><span>Người gửi</span><strong>{detail.data.userName || detail.data.userEmail || '—'}</strong></div>
                    <div className="kv-item"><span>Cập nhật</span><strong>{fmtDate(detail.data.updatedAt)}</strong></div>
                  </div>

                  <div className="um-form" style={{ marginBottom: 16 }}>
                    <div className="kv-grid">
                      <label>
                        <span>Trạng thái</span>
                        <select className="um-select" value={editStatus} onChange={e => setEditStatus(e.target.value)}>
                          {Object.entries(STATUS_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                        </select>
                      </label>
                      <label>
                        <span>Ưu tiên</span>
                        <select className="um-select" value={editPriority} onChange={e => setEditPriority(e.target.value)}>
                          {Object.entries(PRIORITY_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                        </select>
                      </label>
                      <label>
                        <span>Danh mục</span>
                        <select className="um-select" value={editCategory} onChange={e => setEditCategory(e.target.value)}>
                          {Object.entries(CATEGORY_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                        </select>
                      </label>
                      <label>
                        <span>Người phụ trách</span>
                        <select className="um-select" value={editAssignedTo} onChange={e => setEditAssignedTo(e.target.value)}>
                          <option value="">Chưa phân công</option>
                          {assignees.map(u => <option key={u.id} value={u.id}>{u.displayName || u.email}</option>)}
                        </select>
                      </label>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
                      <button className="um-btn-secondary" disabled={savingMeta} onClick={handleSaveMeta}>
                        {savingMeta ? 'Đang lưu…' : 'Lưu phân loại'}
                      </button>
                    </div>
                  </div>

                  <h3 style={{ fontSize: 14, marginBottom: 8 }}>Hội thoại ({detail.data.messages.length})</h3>
                  <div className="thread-list">
                    {!detail.data.messages.length ? (
                      <p className="muted-note">Chưa có tin nhắn nào trong ticket này.</p>
                    ) : detail.data.messages.map(m => (
                      <div className="thread-item" key={m.id}>
                        <div className="thread-meta">
                          <strong>{m.senderName || m.senderRole || 'Hệ thống'}</strong>
                          <span>{fmtDate(m.createdAt)}</span>
                        </div>
                        <p>{m.body}</p>
                      </div>
                    ))}
                  </div>

                  <div className="um-form" style={{ marginTop: 14 }}>
                    <textarea
                      rows={3}
                      placeholder="Nhập nội dung phản hồi…"
                      value={replyBody}
                      onChange={e => setReplyBody(e.target.value)}
                    />
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                      <button className="um-btn-primary" disabled={sending || !replyBody.trim()} onClick={handleSendReply}>
                        <Send size={15} aria-hidden="true" />
                        <span>{sending ? 'Đang gửi…' : 'Gửi phản hồi'}</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
