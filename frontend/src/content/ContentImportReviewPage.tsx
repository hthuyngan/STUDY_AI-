import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Check, RefreshCw } from 'lucide-react'
import { contentRequest, expectArray, expectPaged } from './contentApi'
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
  contentType: 'lesson' | 'assessment'
  contentId: string
  rowVersion?: string
  status?: string
  contentPreview?: { introduction?: string; prompt?: string; formulas?: string; summary?: string; definitions?: string }
}

export default function ContentImportReviewPage({
  canReview,
  canPublish,
  canPublishQuestions,
}: {
  canReview: boolean
  canPublish: boolean
  canPublishQuestions: boolean
}) {
  const [tab, setTab] = useState<'review' | 'errors'>('review')
  const [approvals, setApprovals] = useState<ReviewItem[]>([])
  const [publications, setPublications] = useState<ReviewItem[]>([])
  const [errorsList, setErrorsList] = useState<ErrorReportItem[]>([])
  const [loading, setLoading] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const loadTab = useCallback(async (signal?: AbortSignal) => {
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

  const handleReviewAction = async (item: ReviewItem, action: 'reject' | 'publish') => {
    if (pending) return
    const reason = action === 'reject' ? window.prompt('Nhập lý do từ chối:')?.trim() : undefined
    if (action === 'reject' && !reason) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      const entity = item.contentType === 'lesson' ? 'lessons' : 'questions'
      await contentRequest(`/api/v1/content/${entity}/${encodeURIComponent(item.contentId)}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason, rowVersion: item.rowVersion }),
      })
      const messages = {
        reject: 'Đã từ chối mục nội dung.',
        publish: 'Đã xuất bản nội dung.',
      }
      setNotice(messages[action])
      await loadTab()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xử lý yêu cầu kiểm duyệt.')
    } finally {
      setPending(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    void loadTab(controller.signal)
    return () => controller.abort()
  }, [loadTab])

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
          <h1>Kiểm duyệt nội dung</h1>
          <p>Kiểm duyệt, xuất bản nội dung và xử lý báo lỗi.</p>
        </div>
        <button type="button" className="cm-btn" onClick={() => void loadTab()} disabled={loading}>
          <RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới
        </button>
      </div>

      <div className="cm-tabs content-review-tabs" role="tablist" aria-label="Quy trình nội dung">
        <button type="button" className={`cm-tab ${tab === 'review' ? 'active' : ''}`} onClick={() => setTab('review')}>
          Kiểm duyệt & Xuất bản
        </button>
        <button type="button" className={`cm-tab ${tab === 'errors' ? 'active' : ''}`} onClick={() => setTab('errors')}>
          Báo lỗi nội dung
        </button>
      </div>

      {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div>{error}</div></div>}
      {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}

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
                      <td>{r.contentType === 'lesson' ? 'Bài học' : 'Câu hỏi'}</td>
                      <td><span className={`cm-badge ${contentStatusClass(r.status || 'pending')}`}>{contentStatusLabel(r.status || 'pending')}</span></td>
                      {canPublish && (
                        <td>
                          <div className="cm-actions">
                            {(r.status === 'pending' || r.status === 'in-review' || r.status === 'approved' || r.status === 'draft' || r.status === 'changes-requested') && (
                              <>
                                {(r.contentType === 'lesson' || canPublishQuestions) && (
                                  <button type="button" className="cm-btn cm-btn-primary" disabled={pending} onClick={() => void handleReviewAction(r, 'publish')}>Xuất bản</button>
                                )}
                                <button type="button" className="cm-btn" disabled={pending} onClick={() => void handleReviewAction(r, 'reject')}>Từ chối</button>
                              </>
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
                      <td>{p.contentType === 'lesson' ? 'Bài học' : 'Câu hỏi'}</td>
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
