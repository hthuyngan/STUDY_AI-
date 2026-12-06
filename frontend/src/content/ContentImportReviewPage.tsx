import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Check, RefreshCw, UploadCloud } from 'lucide-react'
import { contentRequest, expectArray, expectObject, expectPaged } from './contentApi'
import MathRenderer from './MathRenderer'
import { contentStatusClass, contentStatusLabel } from './contentStatus'

interface ErrorReportItem {
  id: string
  title?: string
  description?: string
  status?: string
  createdAt?: string
}

interface ReviewItem {
  id: string
  title?: string
  type?: string
  status?: string
  contentPreview?: { introduction?: string; prompt?: string; formulas?: string; summary?: string; definitions?: string }
}

interface PreviewSummary {
  previewToken: string
  expiresAt?: string
  totalItems?: number
  validCount?: number
  errorCount?: number
  errors?: string[]
  items?: { title?: string; type?: string; status?: string }[]
}

export default function ContentImportReviewPage({
  canReview,
  canPublish,
}: {
  canReview: boolean
  canPublish: boolean
}) {
  const [tab, setTab] = useState<'import' | 'review' | 'errors'>('import')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewResult, setPreviewResult] = useState<PreviewSummary | null>(null)
  const [auditNote, setAuditNote] = useState('')
  const [dryRun, setDryRun] = useState(false)
  const [approvals, setApprovals] = useState<ReviewItem[]>([])
  const [publications, setPublications] = useState<ReviewItem[]>([])
  const [errorsList, setErrorsList] = useState<ErrorReportItem[]>([])
  const [loading, setLoading] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const loadTab = useCallback(async (signal?: AbortSignal) => {
    if (tab === 'import') return
    setLoading(true)
    setError(null)
    try {
      if (tab === 'review') {
        const [appRes, pubRes] = await Promise.all([
          canReview ? contentRequest<unknown>('/api/v1/content/approvals', { signal }) : Promise.resolve([]),
          contentRequest<unknown>('/api/v1/content/publications', { signal }),
        ])
        setApprovals(expectArray<ReviewItem>(appRes, 'approvals'))
        setPublications(expectArray<ReviewItem>(pubRes, 'publications'))
      } else {
        const res = await contentRequest<unknown>('/api/v1/content/workspace/error-reports', { signal })
        setErrorsList(expectPaged<ErrorReportItem>(res, 'error-reports').items)
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được dữ liệu.')
    } finally {
      setLoading(false)
    }
  }, [tab, canReview])

  const handleApprovalAction = async (id: string, action: 'approve' | 'reject') => {
    if (pending) return
    const reason = action === 'reject' ? window.prompt('Nhập lý do từ chối:') : undefined
    if (action === 'reject' && !reason?.trim()) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/content/approvals/${id}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action === 'reject' ? { reason: reason!.trim() } : {}),
      })
      setNotice(action === 'approve' ? 'Đã phê duyệt mục nội dung.' : 'Đã từ chối mục nội dung.')
      await loadTab()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xử lý yêu cầu kiểm duyệt.')
    } finally {
      setPending(false)
    }
  }

  const handlePublishItem = async (r: ReviewItem) => {
    if (pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      const entityId = r.id.replace(/^apr_q_/, '')
      const endpoint = (r.type || '').includes('lesson')
        ? `/api/v1/content/lessons/${entityId}/publish`
        : `/api/v1/content/questions/${entityId}/publish`
      await contentRequest(endpoint, { method: 'POST' })
      setNotice('Đã xuất bản nội dung.')
      await loadTab()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xuất bản nội dung.')
    } finally {
      setPending(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    void loadTab(controller.signal)
    return () => controller.abort()
  }, [loadTab])

  const handlePreview = async () => {
    if (!selectedFile || pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      const formData = new FormData()
      formData.append('file', selectedFile)
      const res = expectObject(
        await contentRequest<unknown>('/api/v1/content/import/preview', {
          method: 'POST',
          body: formData,
        }),
        'import preview'
      ) as unknown as PreviewSummary
      if (!res.previewToken) {
        throw new Error('Phản hồi preview thiếu previewToken hợp lệ.')
      }
      setPreviewResult(res)
      setNotice('Đã kiểm tra tệp (Preview). Vui lòng xác nhận để ghi vào hệ thống.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể preview tệp import.')
    } finally {
      setPending(false)
    }
  }

  const handleConfirm = async () => {
    if (!previewResult?.previewToken || pending) return
    if (previewResult.expiresAt && Date.parse(previewResult.expiresAt) < Date.now()) {
      setError('Phiên preview đã hết hạn. Vui lòng preview lại tệp.')
      return
    }
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest('/api/v1/content/import/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          previewToken: previewResult.previewToken,
          auditNote: auditNote.trim() || null,
          dryRun,
        }),
      })
      setPreviewResult(null)
      setSelectedFile(null)
      setAuditNote('')
      setNotice(dryRun ? 'Đã chạy thử (Dry Run) thành công.' : 'Đã xác nhận import dữ liệu thành công.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xác nhận import.')
    } finally {
      setPending(false)
    }
  }

  const resolveErrorReport = async (id: string) => {
    if (pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/content/workspace/error-reports/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'resolved' }),
      })
      setNotice('Đã cập nhật trạng thái báo lỗi.')
      await loadTab()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật báo lỗi.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="content-import-review">
      <div className="cm-header">
        <div>
          <h1>Import & Kiểm duyệt</h1>
          <p>Nhập dữ liệu theo quy trình Preview → Confirm, kiểm duyệt xuất bản và xử lý báo lỗi.</p>
        </div>
        {tab !== 'import' && (
          <button type="button" className="cm-btn" onClick={() => void loadTab()} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới
          </button>
        )}
      </div>

      <div className="cm-tabs content-review-tabs" role="tablist" aria-label="Quy trình nội dung">
        <button type="button" className={`cm-tab ${tab === 'import' ? 'active' : ''}`} onClick={() => setTab('import')}>
          Nhập dữ liệu
        </button>
        <button type="button" className={`cm-tab ${tab === 'review' ? 'active' : ''}`} onClick={() => setTab('review')}>
          Kiểm duyệt & Xuất bản
        </button>
        <button type="button" className={`cm-tab ${tab === 'errors' ? 'active' : ''}`} onClick={() => setTab('errors')}>
          Báo lỗi nội dung
        </button>
      </div>

      {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div>{error}</div></div>}
      {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}

      {tab === 'import' && (
        <section className="cm-card content-import-panel">
          <header className="content-section-heading"><h2>Nhập dữ liệu</h2><p>Xem trước, rà soát lỗi rồi mới xác nhận ghi dữ liệu.</p></header>
          <div className="content-import-body"><div className="cm-form-group">
            <label htmlFor="import-file">Chọn tệp dữ liệu (.json, .csv, .xlsx)</label>
            <input
              id="import-file"
              type="file"
              accept=".json,.csv,.xlsx"
              className="cm-input"
              onChange={e => {
                setSelectedFile(e.target.files?.[0] ?? null)
                setPreviewResult(null)
              }}
            />
          </div>
          {previewResult && (
            <div style={{ marginBottom: 14 }}>
              <div className="cm-grid-4" style={{ marginBottom: 12 }}>
                <div className="cm-kpi"><div className="cm-kpi-label">Tổng mục</div><div className="cm-kpi-value">{previewResult.totalItems ?? previewResult.items?.length ?? '—'}</div></div>
                <div className="cm-kpi"><div className="cm-kpi-label">Hợp lệ</div><div className="cm-kpi-value">{previewResult.validCount ?? '—'}</div></div>
                <div className="cm-kpi"><div className="cm-kpi-label">Lỗi</div><div className="cm-kpi-value">{previewResult.errorCount ?? previewResult.errors?.length ?? 0}</div></div>
                <div className="cm-kpi"><div className="cm-kpi-label">Hết hạn</div><div className="cm-kpi-value" style={{ fontSize: '0.95rem' }}>{previewResult.expiresAt ? new Date(previewResult.expiresAt).toLocaleTimeString('vi-VN') : '—'}</div></div>
              </div>
              <div className="cm-form-group">
                <label>Ghi chú kiểm toán (auditNote)</label>
                <input className="cm-input" value={auditNote} onChange={e => setAuditNote(e.target.value)} placeholder="Ghi chú lý do import…" />
              </div>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.875rem', marginBottom: 10 }}>
                <input type="checkbox" checked={dryRun} onChange={e => setDryRun(e.target.checked)} />
                Chạy thử (Dry Run — không ghi vào DB)
              </label>
            </div>
          )}
          <div className="cm-actions">
            <button type="button" className="cm-btn cm-btn-primary" onClick={() => void handlePreview()} disabled={!selectedFile || pending}>
              <UploadCloud size={16} /> 1. Kiểm tra (Preview)
            </button>
            {previewResult && (
              <button type="button" className="cm-btn cm-btn-primary" onClick={() => void handleConfirm()} disabled={pending}>
                <Check size={16} /> 2. Xác nhận (Confirm)
              </button>
            )}
          </div>
          </div>
        </section>
      )}

      {tab === 'review' && (
        <div className="cm-grid-2">
          <div className="cm-table-wrap">
            <table className="cm-table">
              <thead>
                <tr><th>Hàng đợi duyệt</th><th>Loại</th><th>Trạng thái</th>{canPublish && <th>Thao tác</th>}</tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={canPublish ? 4 : 3}>Đang tải…</td></tr>
                ) : !approvals.length ? (
                  <tr><td colSpan={canPublish ? 4 : 3}>Không có mục chờ duyệt.</td></tr>
                ) : (
                  approvals.map(r => (
                    <tr key={r.id}>
                      <td><div className="content-review-entry"><strong>{r.title || r.id}</strong>{(r.contentPreview?.prompt || r.contentPreview?.introduction) && <MathRenderer content={r.contentPreview.prompt || r.contentPreview.introduction} className="content-review-preview" />}</div></td>
                      <td>{r.type || 'content'}</td>
                      <td><span className={`cm-badge ${contentStatusClass(r.status || 'pending')}`}>{contentStatusLabel(r.status || 'pending')}</span></td>
                      {canPublish && (
                        <td>
                          <div className="cm-actions">
                            {(r.status === 'pending' || r.status === 'in-review') && (
                              <>
                                <button type="button" className="cm-btn cm-btn-primary" disabled={pending} onClick={() => void handleApprovalAction(r.id, 'approve')}>Phê duyệt</button>
                                <button type="button" className="cm-btn" disabled={pending} onClick={() => void handleApprovalAction(r.id, 'reject')}>Từ chối</button>
                              </>
                            )}
                            {r.status === 'approved' && (
                              <button type="button" className="cm-btn cm-btn-primary" disabled={pending} onClick={() => void handlePublishItem(r)}>Xuất bản</button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="cm-table-wrap">
            <table className="cm-table">
              <thead>
                <tr><th>Xuất bản ({canPublish ? 'Có quyền' : 'Chỉ xem'})</th><th>Loại</th><th>Trạng thái</th></tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={3}>Đang tải…</td></tr>
                ) : !publications.length ? (
                  <tr><td colSpan={3}>Chưa có mục xuất bản.</td></tr>
                ) : (
                  publications.map(p => (
                    <tr key={p.id}>
                      <td>{p.title || p.id}</td>
                      <td>{p.type || 'content'}</td>
                      <td><span className={`cm-badge ${contentStatusClass(p.status || 'published')}`}>{contentStatusLabel(p.status || 'published')}</span></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'errors' && (
        <div className="cm-table-wrap">
          <table className="cm-table">
            <thead>
              <tr><th>Tiêu đề</th><th>Mô tả</th><th>Trạng thái</th><th>Thao tác</th></tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={4}>Đang tải danh sách báo lỗi…</td></tr>
              ) : !errorsList.length ? (
                <tr><td colSpan={4}>Không có báo lỗi nội dung nào.</td></tr>
              ) : (
                errorsList.map(errItem => (
                  <tr key={errItem.id}>
                    <td>{errItem.title || errItem.id}</td>
                    <td>{errItem.description || '—'}</td>
                    <td><span className={`cm-badge ${contentStatusClass(errItem.status || 'open')}`}>{contentStatusLabel(errItem.status || 'open')}</span></td>
                    <td>
                      <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => void resolveErrorReport(errItem.id)}>
                        Đánh dấu đã xử lý
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
