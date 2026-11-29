import { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  FileQuestion,
  FolderTree,
  RefreshCw,
} from 'lucide-react'
import { contentRequest, expectObject } from './contentApi'
import type { ContentView } from './ContentShell'

interface WorkspaceDashboard {
  totalLessons?: number
  draftLessons?: number
  publishedLessons?: number
  totalQuestions?: number
  pendingQuestions?: number
  openErrorReports?: number
  pendingReviews?: number
  chapterProgress?: { id: string; title: string; lessonCount?: number; publishedCount?: number; status?: string }[]
  recentActivities?: { id: string; actor?: string; action?: string; targetTitle?: string; timestamp?: string }[]
  queueItems?: { id: string; type?: string; title?: string; status?: string; createdAt?: string }[]
}

export default function ContentOverviewPage({ onNavigate }: { onNavigate: (view: ContentView) => void }) {
  const [data, setData] = useState<WorkspaceDashboard | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const res = await contentRequest<unknown>('/api/v1/content/workspace/dashboard', { signal })
      setData(expectObject(res, 'workspace dashboard') as WorkspaceDashboard)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được dữ liệu tổng quan.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  return (
    <div>
      <div className="cm-header">
        <div>
          <h1>Tổng quan nội dung</h1>
          <p>Theo dõi tiến độ học liệu, hàng đợi kiểm duyệt và báo lỗi nội dung.</p>
        </div>
        <div className="cm-actions">
          <button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'spin' : ''} />
            Làm mới
          </button>
        </div>
      </div>

      {error && (
        <div className="cm-alert cm-alert-error" role="alert">
          <AlertTriangle size={18} />
          <div>
            <strong>Không tải được tổng quan</strong>
            <div>{error}</div>
          </div>
        </div>
      )}

      <div className="cm-grid-4">
        <div className="cm-kpi">
          <div className="cm-kpi-label"><BookOpen size={15} /> Tổng bài học</div>
          <div className="cm-kpi-value">{loading ? '—' : (data?.totalLessons ?? '—')}</div>
          <div className="cm-kpi-sub">Đã xuất bản: {loading ? '—' : (data?.publishedLessons ?? '—')}</div>
        </div>
        <div className="cm-kpi">
          <div className="cm-kpi-label"><FolderTree size={15} /> Bài học nháp</div>
          <div className="cm-kpi-value">{loading ? '—' : (data?.draftLessons ?? '—')}</div>
          <div className="cm-kpi-sub">Chờ hoàn thiện hoặc gửi duyệt</div>
        </div>
        <div className="cm-kpi">
          <div className="cm-kpi-label"><FileQuestion size={15} /> Ngân hàng câu hỏi</div>
          <div className="cm-kpi-value">{loading ? '—' : (data?.totalQuestions ?? '—')}</div>
          <div className="cm-kpi-sub">Chờ xử lý: {loading ? '—' : (data?.pendingQuestions ?? '—')}</div>
        </div>
        <div className="cm-kpi">
          <div className="cm-kpi-label"><AlertTriangle size={15} /> Báo lỗi & Kiểm duyệt</div>
          <div className="cm-kpi-value">{loading ? '—' : (data?.openErrorReports ?? '—')}</div>
          <div className="cm-kpi-sub">Hàng đợi duyệt: {loading ? '—' : (data?.pendingReviews ?? '—')}</div>
        </div>
      </div>

      <div className="cm-grid-2">
        <section className="cm-card">
          <div className="cm-header" style={{ marginBottom: 12 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1rem' }}>Tiến độ theo chương</h2>
            </div>
            <button type="button" className="cm-btn cm-btn-sm" onClick={() => onNavigate('curriculum')}>
              Mở chương trình
            </button>
          </div>
          {loading ? (
            <p style={{ color: '#5c665f', fontSize: '0.875rem' }}>Đang tải tiến độ…</p>
          ) : !data?.chapterProgress?.length ? (
            <p style={{ color: '#5c665f', fontSize: '0.875rem' }}>Chưa có dữ liệu tiến độ theo chương.</p>
          ) : (
            <div className="cm-table-wrap">
              <table className="cm-table">
                <thead>
                  <tr>
                    <th>Chương</th>
                    <th>Bài học</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {data.chapterProgress.map(ch => (
                    <tr key={ch.id}>
                      <td>{ch.title}</td>
                      <td>{ch.publishedCount ?? 0} / {ch.lessonCount ?? 0}</td>
                      <td><span className="cm-badge">{ch.status || 'active'}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="cm-card">
          <div className="cm-header" style={{ marginBottom: 12 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1rem' }}>Hàng đợi cần xử lý</h2>
            </div>
            <button type="button" className="cm-btn cm-btn-sm" onClick={() => onNavigate('import-review')}>
              Mở kiểm duyệt
            </button>
          </div>
          {loading ? (
            <p style={{ color: '#5c665f', fontSize: '0.875rem' }}>Đang tải hàng đợi…</p>
          ) : !data?.queueItems?.length ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#5c665f', fontSize: '0.875rem' }}>
              <CheckCircle2 size={16} /> Không có mục tồn đọng cần xử lý.
            </div>
          ) : (
            <div className="cm-table-wrap">
              <table className="cm-table">
                <thead>
                  <tr>
                    <th>Mục</th>
                    <th>Loại</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {data.queueItems.map(item => (
                    <tr key={item.id}>
                      <td>{item.title || item.id}</td>
                      <td>{item.type || 'content'}</td>
                      <td><span className="cm-badge cm-badge-warn">{item.status || 'pending'}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
