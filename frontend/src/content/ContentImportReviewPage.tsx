import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Check, RefreshCw, UploadCloud } from 'lucide-react'
import { asArray, contentRequest } from './contentApi'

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
}

export default function ContentImportReviewPage({ isAdmin }: { isAdmin: boolean }) {
  const [tab, setTab] = useState<'import' | 'review' | 'errors'>('import')
  const [importJson, setImportJson] = useState('')
  const [previewResult, setPreviewResult] = useState<unknown>(null)
  const [reviews, setReviews] = useState<ReviewItem[]>([])
  const [errorsList, setErrorsList] = useState<ErrorReportItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const loadTab = useCallback(async () => {
    if (tab === 'import') return
    setLoading(true)
    setError(null)
    try {
      if (tab === 'review') {
        const res = await contentRequest<unknown>('/api/v1/content/review/queue')
        setReviews(asArray<ReviewItem>(res))
      } else {
        const res = await contentRequest<unknown>('/api/v1/content/workspace/error-reports')
        setErrorsList(asArray<ErrorReportItem>(res))
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được dữ liệu.')
    } finally {
      setLoading(false)
    }
  }, [tab])

  useEffect(() => {
    void loadTab()
  }, [loadTab])

  const handlePreview = async () => {
    setError(null)
    setNotice(null)
    let parsed: unknown
    try {
      parsed = JSON.parse(importJson)
    } catch {
      setError('Dữ liệu JSON chưa hợp lệ.')
      return
    }
    try {
      const res = await contentRequest('/api/v1/content/import/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed),
      })
      setPreviewResult(res)
      setNotice('Đã kiểm tra dữ liệu (Preview). Vui lòng xác nhận để ghi vào hệ thống.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể preview dữ liệu import.')
    }
  }

  const handleConfirm = async () => {
    if (!previewResult) return
    setError(null)
    setNotice(null)
    try {
      await contentRequest('/api/v1/content/import/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(previewResult),
      })
      setPreviewResult(null)
      setImportJson('')
      setNotice('Đã xác nhận import dữ liệu thành công.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xác nhận import.')
    }
  }

  const resolveErrorReport = async (id: string) => {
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
    }
  }

  return (
    <div>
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

      <div className="cm-tabs" role="tablist">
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
        <div className="cm-card">
          <div className="cm-form-group">
            <label>Dữ liệu JSON cần nhập</label>
            <textarea
              className="cm-textarea"
              rows={8}
              value={importJson}
              onChange={e => setImportJson(e.target.value)}
              placeholder='{"items": [...]}'
            />
          </div>
          <div className="cm-actions">
            <button type="button" className="cm-btn cm-btn-primary" onClick={() => void handlePreview()} disabled={!importJson.trim()}>
              <UploadCloud size={16} /> 1. Kiểm tra (Preview)
            </button>
            {Boolean(previewResult) && (
              <button type="button" className="cm-btn cm-btn-primary" onClick={() => void handleConfirm()}>
                <Check size={16} /> 2. Xác nhận ghi dữ liệu (Confirm)
              </button>
            )}
          </div>
        </div>
      )}

      {tab === 'review' && (
        <div className="cm-table-wrap">
          <table className="cm-table">
            <thead>
              <tr><th>Mục</th><th>Loại</th><th>Trạng thái</th><th>Quyền</th></tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={4}>Đang tải hàng đợi kiểm duyệt…</td></tr>
              ) : !reviews.length ? (
                <tr><td colSpan={4}>Không có mục nào đang chờ kiểm duyệt.</td></tr>
              ) : (
                reviews.map(r => (
                  <tr key={r.id}>
                    <td>{r.title || r.id}</td>
                    <td>{r.type || 'content'}</td>
                    <td><span className="cm-badge cm-badge-warn">{r.status || 'pending'}</span></td>
                    <td>{isAdmin ? 'Có quyền xuất bản' : 'Chỉ xem'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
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
                    <td><span className="cm-badge">{errItem.status || 'open'}</span></td>
                    <td>
                      <button type="button" className="cm-btn cm-btn-sm" onClick={() => void resolveErrorReport(errItem.id)}>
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
