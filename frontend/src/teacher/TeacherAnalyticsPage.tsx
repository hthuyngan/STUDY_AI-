import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Check, RefreshCw } from 'lucide-react'
import { contentRequest, expectArray, expectObject } from '../content/contentApi'

interface ClassroomRef {
  id: string
  name: string
}

interface AnalyticsData {
  averageScore?: number
  completionRate?: number
  activeStudents?: number
}

interface RecommendationItem {
  id?: string
  title?: string
  description?: string
}

export default function TeacherAnalyticsPage() {
  const [classrooms, setClassrooms] = useState<ClassroomRef[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null)
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const loadClassrooms = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const res = await contentRequest<unknown>('/api/v1/teacher/classrooms', { signal })
      const list = expectArray<ClassroomRef>(res, 'lớp học')
      setClassrooms(list)
      if (list[0] && !selectedId) setSelectedId(list[0].id)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được danh sách lớp.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [selectedId])

  useEffect(() => {
    const controller = new AbortController()
    void loadClassrooms(controller.signal)
    return () => controller.abort()
  }, [loadClassrooms])

  useEffect(() => {
    if (!selectedId) return
    const controller = new AbortController()
    const loadDetail = async () => {
      setLoading(true)
      setError(null)
      try {
        const [anaRes, recRes] = await Promise.all([
          contentRequest<unknown>(`/api/v1/teacher/classrooms/${selectedId}/analytics`, { signal: controller.signal }),
          contentRequest<unknown>(`/api/v1/teacher/classrooms/${selectedId}/recommendations`, { signal: controller.signal }),
        ])
        setAnalytics(expectObject(anaRes, 'phân tích lớp học') as AnalyticsData)
        setRecommendations(expectArray<RecommendationItem>(recRes, 'khuyến nghị'))
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setError(err instanceof Error ? err.message : 'Không tải được phân tích lớp học.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void loadDetail()
    return () => controller.abort()
  }, [selectedId])

  const resolveAllAlerts = async () => {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      await contentRequest('/api/v1/teacher/alerts/resolve-all', { method: 'POST' })
      setNotice('Đã đánh dấu xử lý tất cả cảnh báo.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xử lý cảnh báo.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div>
      <div className="cm-header">
        <div>
          <h1>Phân tích học tập</h1>
          <p>Theo dõi tiến độ, điểm trung bình và khuyến nghị sư phạm theo lớp.</p>
        </div>
        <div className="cm-actions">
          <select className="cm-select" value={selectedId} onChange={e => setSelectedId(e.target.value)}>
            {classrooms.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button type="button" className="cm-btn" onClick={() => void resolveAllAlerts()} disabled={pending}>
            Xử lý cảnh báo
          </button>
          <button type="button" className="cm-btn" onClick={() => void loadClassrooms()} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới
          </button>
        </div>
      </div>

      {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div>{error}</div></div>}
      {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}

      <div className="cm-grid-4">
        <div className="cm-kpi">
          <div className="cm-kpi-label">Điểm trung bình</div>
          <div className="cm-kpi-value">{loading ? '—' : (analytics?.averageScore ?? '—')}</div>
        </div>
        <div className="cm-kpi">
          <div className="cm-kpi-label">Tỉ lệ hoàn thành</div>
          <div className="cm-kpi-value">{loading ? '—' : (analytics?.completionRate != null ? `${analytics.completionRate}%` : '—')}</div>
        </div>
        <div className="cm-kpi">
          <div className="cm-kpi-label">Học sinh hoạt động</div>
          <div className="cm-kpi-value">{loading ? '—' : (analytics?.activeStudents ?? '—')}</div>
        </div>
        <div className="cm-kpi">
          <div className="cm-kpi-label">Khuyến nghị</div>
          <div className="cm-kpi-value">{loading ? '—' : recommendations.length}</div>
        </div>
      </div>

      <div className="cm-card">
        <h2 style={{ margin: '0 0 12px', fontSize: '1rem' }}>Khuyến nghị sư phạm</h2>
        {!recommendations.length ? (
          <p style={{ color: '#5c665f', fontSize: '0.875rem' }}>Chưa có khuyến nghị nào cho lớp này.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {recommendations.map((r, idx) => (
              <div key={r.id ?? idx} style={{ padding: 12, border: '1px solid #e2e4dc', borderRadius: 8 }}>
                <strong>{r.title || `Khuyến nghị #${idx + 1}`}</strong>
                {r.description && <p style={{ margin: '4px 0 0', fontSize: '0.875rem' }}>{r.description}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
