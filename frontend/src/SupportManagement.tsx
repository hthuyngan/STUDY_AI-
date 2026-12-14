import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, CircleAlert, LifeBuoy, Mail, RefreshCw, Send, X } from 'lucide-react'
import {
  ApiError,
  getSupportStats,
  getSupportTicketDetail,
  listSupportTickets,
  replySupportTicket,
  type SupportStats,
  type SupportTicketDetail,
  type SupportTicketsResponse,
} from './api'

type Resource<T> = { kind: 'loading' } | { kind: 'error'; error: ApiError } | { kind: 'ready'; data: T }

const isReplied = (status: string) => status !== 'OPEN'
const statusLabel = (status: string) => (isReplied(status) ? 'Đã phản hồi' : 'Chưa phản hồi')
const statusTone = (status: string) => (isReplied(status) ? 'active' : 'pending')

function fmtDate(value: string) {
  const parsed = Date.parse(value)
  return Number.isFinite(parsed)
    ? new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(parsed))
    : '—'
}

export default function SupportManagement() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [reload, setReload] = useState(0)

  const [list, setList] = useState<Resource<SupportTicketsResponse>>({ kind: 'loading' })
  const [stats, setStats] = useState<SupportStats | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selectedIdRef = useRef<string | null>(null)
  selectedIdRef.current = selectedId
  const [detail, setDetail] = useState<Resource<SupportTicketDetail> | null>(null)

  const [replyBody, setReplyBody] = useState('')
  const [sending, setSending] = useState(false)
  const pendingMessageIdRef = useRef<{ ticketId: string; body: string; id: string } | null>(null)
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort('timeout'), 10000)
    setList({ kind: 'loading' })
    listSupportTickets({ search, status, page, pageSize: 15 }, controller.signal)
      .then(data => { if (!controller.signal.aborted) setList({ kind: 'ready', data }) })
      .catch(e => {
        if (!controller.signal.aborted || controller.signal.reason === 'timeout') {
          setList({ kind: 'error', error: e instanceof ApiError ? e : new ApiError(0, 'Kết nối quá thời gian chờ.') })
        }
      })
      .finally(() => window.clearTimeout(timeout))
    getSupportStats(controller.signal)
      .then(s => { if (!controller.signal.aborted) setStats(s) })
      .catch(() => {})
    return () => { controller.abort(); window.clearTimeout(timeout) }
  }, [search, status, page, reload])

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
      })
      .catch(e => {
        if (!controller.signal.aborted && selectedIdRef.current === selectedId) {
          setDetail({ kind: 'error', error: e instanceof ApiError ? e : new ApiError(0, 'Không tải được chi tiết yêu cầu.') })
        }
      })
    return () => controller.abort()
  }, [selectedId])

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 3500)
    return () => window.clearTimeout(t)
  }, [toast])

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
      const updated = await replySupportTicket(targetId, { body: trimmed, nextStatus: 'RESOLVED', clientMessageId })
      pendingMessageIdRef.current = null
      if (selectedIdRef.current === targetId) {
        setDetail({ kind: 'ready', data: updated })
        setReplyBody('')
      }
      setReload(n => n + 1)
      setToast({ kind: 'success', text: 'Đã gửi email phản hồi cho người dùng.' })
    } catch (e) {
      setToast({ kind: 'error', text: e instanceof ApiError ? e.message : 'Gửi email phản hồi thất bại.' })
    } finally {
      setSending(false)
    }
  }

  const resetFilters = () => { setSearch(''); setStatus(''); setPage(1) }
  const data = list.kind === 'ready' ? list.data : null
  const totalPages = data ? Math.max(1, Math.ceil(data.total / Math.max(1, data.pageSize))) : 1

  return (
    <div className="admin-page admin-support-page">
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
          <p>Tiếp nhận yêu cầu hỗ trợ và gửi phản hồi qua email cho người dùng.</p>
        </div>
        <div className="page-actions">
          <button className="refresh-button" onClick={() => setReload(n => n + 1)} disabled={list.kind === 'loading'}>
            <RefreshCw size={16} className={list.kind === 'loading' ? 'spin' : ''} aria-hidden="true" />
            <span>Tải lại</span>
          </button>
        </div>
      </div>

      <section className="kpi-grid">
        <article className="kpi-card">
          <div className="kpi-head"><span>Tổng yêu cầu</span><LifeBuoy size={16} /></div>
          <div className="kpi-value">{stats ? stats.total : '—'}</div>
          <div className="kpi-sub">Toàn bộ yêu cầu hỗ trợ</div>
        </article>
        <article className="kpi-card">
          <div className="kpi-head"><span>Chưa phản hồi</span><CircleAlert size={16} /></div>
          <div className="kpi-value">{stats ? stats.openCount : '—'}</div>
          <div className="kpi-sub">Đang chờ Admin phản hồi</div>
        </article>
        <article className="kpi-card">
          <div className="kpi-head"><span>Đã phản hồi</span><Mail size={16} /></div>
          <div className="kpi-value">{stats ? stats.repliedCount : '—'}</div>
          <div className="kpi-sub">Đã gửi email phản hồi</div>
        </article>
      </section>

      <div className="um-toolbar">
        <input
          className="um-search"
          type="search"
          placeholder="Tìm theo tên, email, tiêu đề…"
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1) }}
        />
        <select className="um-select" aria-label="Lọc trạng thái" value={status} onChange={e => { setStatus(e.target.value); setPage(1) }}>
          <option value="">Tất cả trạng thái</option>
          <option value="OPEN">Chưa phản hồi</option>
          <option value="RESOLVED">Đã phản hồi</option>
        </select>
        {(search || status) && (
          <button className="um-btn-secondary" onClick={resetFilters}>Đặt lại</button>
        )}
      </div>

      <section className="panel">
        {list.kind === 'loading' ? (
          <div className="loading-lines"><i className="skeleton" /><i className="skeleton" /><i className="skeleton" /></div>
        ) : list.kind === 'error' ? (
          <div className="error-banner" role="alert">
            <CircleAlert size={18} />
            <div><strong>Không tải được danh sách yêu cầu</strong><p>{list.error.message}</p></div>
            <button onClick={() => setReload(n => n + 1)}>Thử lại</button>
          </div>
        ) : (
          <>
            <div className="support-table-heading">
              <div><h2>Danh sách yêu cầu</h2><p>{data?.total ?? 0} yêu cầu phù hợp với bộ lọc</p></div>
            </div>
            <div className="um-table-wrap">
              <table className="um-table">
                <thead>
                  <tr>
                    <th>Mã</th>
                    <th>Tiêu đề</th>
                    <th>Người gửi</th>
                    <th>Trạng thái</th>
                    <th>Cập nhật</th>
                    <th><span className="sr-only">Thao tác</span></th>
                  </tr>
                </thead>
                <tbody>
                  {!data?.items.length ? (
                    <tr><td colSpan={6}><div className="support-table-empty"><span className="empty-icon"><LifeBuoy size={22} aria-hidden="true" /></span><div><strong>Chưa có yêu cầu hỗ trợ</strong><p>Yêu cầu mới sẽ xuất hiện tại đây.</p></div></div></td></tr>
                  ) : (data?.items ?? []).map(t => (
                    <tr key={t.id} className="support-data-row" onClick={() => setSelectedId(t.id)}>
                      <td><span className="mono">{t.ticketCode || t.id.slice(0, 8)}</span></td>
                      <td className="support-subject-cell"><strong>{t.subject}</strong></td>
                      <td>
                        <div>{t.userName || '—'}</div>
                        <div className="muted-note">{t.userEmail || '—'}</div>
                      </td>
                      <td><span className={`badge ${statusTone(t.status)}`}>{statusLabel(t.status)}</span></td>
                      <td className="support-date-cell">{fmtDate(t.updatedAt)}</td>
                      <td><button className="um-btn-secondary support-open-button" onClick={e => { e.stopPropagation(); setSelectedId(t.id) }}>Chi tiết</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="um-pagination">
              <span>Trang {page}/{totalPages} ({data?.total ?? 0} yêu cầu)</span>
              <div>
                <button className="um-btn-secondary" disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}>Trước</button>
                <button className="um-btn-secondary" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Sau</button>
              </div>
            </div>
          </>
        )}
      </section>

      {selectedId && (
        <div className="um-detail-backdrop" onClick={() => setSelectedId(null)}>
          <aside className="um-detail" aria-label="Chi tiết yêu cầu hỗ trợ" onClick={e => e.stopPropagation()}>
            <header className="um-detail-head">
              <div>
                <span className="eyebrow">CHI TIẾT YÊU CẦU</span>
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
                    <div className="kv-item"><span>Người gửi</span><strong>{detail.data.userName || '—'}</strong></div>
                    <div className="kv-item"><span>Email</span><strong>{detail.data.userEmail || '—'}</strong></div>
                    <div className="kv-item"><span>Trạng thái</span><strong>{statusLabel(detail.data.status)}</strong></div>
                    <div className="kv-item"><span>Cập nhật</span><strong>{fmtDate(detail.data.updatedAt)}</strong></div>
                  </div>

                  <h3 style={{ fontSize: 14, marginBottom: 8 }}>Nội dung & Phản hồi email</h3>
                  <div className="thread-list">
                    {!detail.data.messages.length ? (
                      <p className="muted-note">Chưa có nội dung trong yêu cầu này.</p>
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
                    <label>
                      <span>Soạn email phản hồi tới {detail.data.userEmail || 'người dùng'}</span>
                      <textarea
                        rows={4}
                        placeholder="Nhập nội dung email phản hồi…"
                        value={replyBody}
                        onChange={e => setReplyBody(e.target.value)}
                      />
                    </label>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                      <button className="um-btn-primary" disabled={sending || !replyBody.trim()} onClick={handleSendReply}>
                        <Send size={15} aria-hidden="true" />
                        <span>{sending ? 'Đang gửi email…' : 'Gửi email phản hồi'}</span>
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
