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
  publishedCount?: number
  draftCount?: number
  pendingReviewCount?: number
  openErrorReportsCount?: number
  totalQuestions?: number
  totalExams?: number
  totalMaterials?: number
  aiSourcesIndexedCount?: number
  aiSourcesFailedCount?: number
  questionsByChapter?: { chapterCode: string; chapterTitle: string; questionCount: number; lessonCount: number }[]
  recentEdits?: { id: string; entityType: string; title: string; action: string; actor: string; timestamp: string }[]
  /* Optional older fields are normalized for deployments during rollout. */
  publishedLessons?: number
  openErrorReports?: number
  pendingReviews?: number
  queueItems?: { id: string; type?: string; title?: string; status?: string; createdAt?: string }[]
}

export default function ContentOverviewPage({ onNavigate }: { onNavigate: (view: ContentView) => void }) {
  const [data, setData] = useState<WorkspaceDashboard | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const chapterStats = data?.questionsByChapter ?? []
  const activityItems = data?.recentEdits ?? []
  const number = (value: number | null | undefined) => value == null ? '—' : new Intl.NumberFormat('vi-VN').format(value)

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
    <div className="content-overview">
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

      <section className="metrics content-metrics" aria-label="Chỉ số nội dung" aria-busy={loading}>
        <div className="metric"><div className="metric-label">Bài học<BookOpen size={18} /></div><div className="metric-value">{loading ? '—' : number(data?.totalLessons)}</div><p>Đã xuất bản: {loading ? '—' : number(data?.publishedCount ?? data?.publishedLessons)}</p></div>
        <div className="metric"><div className="metric-label">Bài học nháp<FolderTree size={18} /></div><div className="metric-value">{loading ? '—' : number(data?.draftCount)}</div><p>Chờ kiểm duyệt: {loading ? '—' : number(data?.pendingReviewCount ?? data?.pendingReviews)}</p></div>
        <div className="metric"><div className="metric-label">Ngân hàng câu hỏi<FileQuestion size={18} /></div><div className="metric-value">{loading ? '—' : number(data?.totalQuestions)}</div><p>Tổng số câu hỏi trong hệ thống</p></div>
        <div className="metric"><div className="metric-label">Báo lỗi nội dung<AlertTriangle size={18} /></div><div className="metric-value">{loading ? '—' : number(data?.openErrorReportsCount ?? data?.openErrorReports)}</div><p>Nguồn AI đã lập chỉ mục: {loading ? '—' : number(data?.aiSourcesIndexedCount)}</p></div>
      </section>

      <div className="cm-grid-2">
        <section className="cm-card content-chapter-chart">
          <div className="cm-header" style={{ marginBottom: 12 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1rem' }}>Câu hỏi theo chương</h2>
            </div>
            <button type="button" className="cm-btn cm-btn-sm" onClick={() => onNavigate('curriculum')}>
              Mở chương trình
            </button>
          </div>
          {loading ? (
            <p style={{ color: '#5c665f', fontSize: '0.875rem' }}>Đang tải tiến độ…</p>
          ) : !chapterStats.length ? (
            <p className="content-inline-state">Chưa có dữ liệu câu hỏi theo chương.</p>
          ) : (
            <div className="content-chapter-bars" role="list" aria-label="Số câu hỏi theo chương">
              {chapterStats.map((ch, index) => {
                const max = Math.max(1, ...chapterStats.map(item => item.questionCount))
                return <div className="content-chapter-bar" role="listitem" key={`${ch.chapterCode}-${ch.chapterTitle}-${index}`}><div className="content-chapter-bar-label"><strong>{ch.chapterTitle}</strong><span>{number(ch.questionCount)} câu hỏi · {number(ch.lessonCount)} bài học</span></div><div className="content-chapter-track"><span style={{ width: `${ch.questionCount / max * 100}%` }} /></div></div>
              })}
            </div>
          )}
        </section>

        <section className="cm-card">
          <div className="cm-header" style={{ marginBottom: 12 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1rem' }}>Hoạt động nội dung gần đây</h2>
            </div>
            <button type="button" className="cm-btn cm-btn-sm" onClick={() => onNavigate('import-review')}>
              Mở kiểm duyệt
            </button>
          </div>
          {loading ? (
            <p style={{ color: '#5c665f', fontSize: '0.875rem' }}>Đang tải hàng đợi…</p>
          ) : !activityItems.length ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#5c665f', fontSize: '0.875rem' }}>
              <CheckCircle2 size={16} /> Chưa có hoạt động nội dung gần đây.
            </div>
          ) : (
            <div className="cm-table-wrap">
              <table className="cm-table">
                <thead>
                  <tr>
                    <th>Mục</th>
                    <th>Loại</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {activityItems.map((item, index) => (
                    <tr key={`${item.id}-${item.action}-${item.timestamp}-${index}`}>
                      <td>{item.title || item.id}<small className="content-activity-actor">{item.actor}</small></td>
                      <td>{item.entityType}</td>
                      <td><span>{item.action}</span><small className="content-activity-actor">{item.timestamp ? new Date(item.timestamp).toLocaleString('vi-VN') : ''}</small></td>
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
