import { useEffect, useState } from 'react'
import { CircleAlert, History, RefreshCw, X } from 'lucide-react'
import { ApiError, listAuditLogs, type AuditLogItem, type AuditLogsResponse } from './api'

type Resource<T> = { kind: 'loading' } | { kind: 'error'; error: ApiError } | { kind: 'ready'; data: T }

const REDACT_KEYS = /password|secret|token|apikey|api_key|authorization|credential|privatekey|private_key/i

function redactPayload(value: unknown): unknown {
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      return redactPayload(parsed)
    } catch {
      return '[Nội dung chuỗi không phải JSON — đã ẩn để bảo mật]'
    }
  }
  if (Array.isArray(value)) return value.map(redactPayload)
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = REDACT_KEYS.test(k) ? '[REDACTED]' : redactPayload(v)
    }
    return out
  }
  return value
}

const fmtDate = (v: string) =>
  Number.isFinite(Date.parse(v))
    ? new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(v))
    : '—'

export default function AuditLogsManagement() {
  const [action, setAction] = useState('')
  const [targetId, setTargetId] = useState('')
  const [page, setPage] = useState(1)
  const [reload, setReload] = useState(0)
  const [logs, setLogs] = useState<Resource<AuditLogsResponse>>({ kind: 'loading' })
  const [selected, setSelected] = useState<AuditLogItem | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort('timeout'), 10000)
    setLogs({ kind: 'loading' })
    listAuditLogs({ action, targetId, page, pageSize: 20 }, controller.signal)
      .then(data => { if (!controller.signal.aborted) setLogs({ kind: 'ready', data }) })
      .catch(e => {
        if (!controller.signal.aborted || controller.signal.reason === 'timeout') {
          setLogs({ kind: 'error', error: e instanceof ApiError ? e : new ApiError(0, 'Kết nối quá thời gian chờ.') })
        }
      })
      .finally(() => window.clearTimeout(timeout))
    return () => { controller.abort(); window.clearTimeout(timeout) }
  }, [action, targetId, page, reload])

  const data = logs.kind === 'ready' ? logs.data : null
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1

  return (
    <div className="admin-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">HỆ THỐNG</div>
          <h1>Nhật ký</h1>
          <p>Theo dõi lịch sử thao tác quản trị trên hệ thống.</p>
        </div>
        <div className="page-actions">
          <button className="refresh-button" onClick={() => setReload(n => n + 1)} disabled={logs.kind === 'loading'}>
            <RefreshCw size={16} className={logs.kind === 'loading' ? 'spin' : ''} aria-hidden="true" />
            <span>Tải lại</span>
          </button>
        </div>
      </div>

      <div className="um-toolbar">
        <input
          className="um-search"
          type="search"
          placeholder="Lọc theo hành động (action)…"
          value={action}
          onChange={e => { setAction(e.target.value); setPage(1) }}
        />
        <input
          className="um-search"
          type="search"
          placeholder="Lọc theo Target ID…"
          value={targetId}
          onChange={e => { setTargetId(e.target.value); setPage(1) }}
        />
        {(action || targetId) && (
          <button className="um-btn-secondary" onClick={() => { setAction(''); setTargetId(''); setPage(1) }}>Đặt lại</button>
        )}
      </div>

      <section className="panel">
        {logs.kind === 'loading' ? (
          <div className="loading-lines"><i className="skeleton" /><i className="skeleton" /><i className="skeleton" /></div>
        ) : logs.kind === 'error' ? (
          <div className="error-banner" role="alert">
            <CircleAlert size={18} />
            <div style={{ flex: 1 }}><strong>Chưa tải được nhật ký</strong><p>{logs.error.message}</p></div>
            <button className="um-btn-secondary" onClick={() => setReload(n => n + 1)}>Thử lại</button>
          </div>
        ) : !data?.items.length ? (
          <div className="empty">
            <span className="empty-icon"><History size={24} /></span>
            <h3>Chưa có nhật ký</h3>
            <p>API chưa ghi nhận thao tác nào khớp với bộ lọc hiện tại.</p>
          </div>
        ) : (
          <>
            <div className="um-table-wrap">
              <table className="um-table">
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Người thực hiện</th>
                    <th>Hành động</th>
                    <th>Đối tượng</th>
                    <th>Target ID</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map(item => (
                    <tr key={item.id} className="clickable" onClick={() => setSelected(item)}>
                      <td>{fmtDate(item.timestamp)}</td>
                      <td><strong>{item.actor || '—'}</strong></td>
                      <td>{item.action}</td>
                      <td>{item.targetType || '—'}</td>
                      <td><code>{item.targetId || '—'}</code></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {totalPages > 1 && (
              <div className="um-pagination">
                <span>Trang {data.page} / {totalPages} ({data.total} bản ghi)</span>
                <div className="um-page-actions">
                  <button className="um-btn-secondary" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Trước</button>
                  <button className="um-btn-secondary" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Sau</button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {selected && (
        <div className="um-detail-backdrop" onClick={() => setSelected(null)}>
          <aside className="um-detail" aria-label="Chi tiết nhật ký" onClick={e => e.stopPropagation()}>
            <header className="um-detail-head">
              <div>
                <span className="eyebrow">CHI TIẾT NHẬT KÝ</span>
                <h2>{selected.action}</h2>
              </div>
              <button className="icon-button" aria-label="Đóng" onClick={() => setSelected(null)}><X size={18} /></button>
            </header>
            <div className="um-detail-body">
              <div className="kv-grid" style={{ marginBottom: 16 }}>
                <div className="kv-item"><span>Thời gian</span><strong>{fmtDate(selected.timestamp)}</strong></div>
                <div className="kv-item"><span>Người thực hiện</span><strong>{selected.actor || '—'}</strong></div>
                <div className="kv-item"><span>Loại đối tượng</span><strong>{selected.targetType || '—'}</strong></div>
                <div className="kv-item"><span>Target ID</span><strong>{selected.targetId || '—'}</strong></div>
              </div>
              <h3 style={{ fontSize: 14, marginBottom: 8 }}>Payload (đã ẩn thông tin nhạy cảm)</h3>
              <pre className="json-pre">{JSON.stringify(redactPayload(selected.payload ?? {}), null, 2)}</pre>
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
