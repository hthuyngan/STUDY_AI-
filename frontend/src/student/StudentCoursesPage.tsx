import { useCallback, useEffect, useState } from 'react'
import { BookOpen, RefreshCw, X } from 'lucide-react'
import { contentRequest } from '../content/contentApi'
import { EmptyState, ErrorState, PageHeader } from './studentShared'

type Course = {
  id: string
  title: string
  description: string
  subject: string
  grade: string
  priceVnd: number
  publishedAt?: string | null
}

const fmtDate = (value?: string | null) =>
  value && Number.isFinite(Date.parse(value))
    ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' }).format(new Date(value))
    : '—'

export default function StudentCoursesPage() {
  const [items, setItems] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<Course | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await contentRequest<{ items: Course[] }>('/api/v1/student/courses')
      setItems(result.items)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tải được khóa học.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const openDetail = async (id: string) => {
    setDetailLoading(true)
    setError('')
    try {
      const detail = await contentRequest<Course>(`/api/v1/student/courses/${encodeURIComponent(id)}`)
      setSelected(detail)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không tải được chi tiết khóa học.')
    } finally {
      setDetailLoading(false)
    }
  }

  return (
    <div className="student-page">
      <PageHeader
        title="Khóa học giáo viên"
        description="Danh sách khóa học Toán 12 đã được quản trị viên phê duyệt."
        action={
          <button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'spin' : ''} /> Làm mới
          </button>
        }
      />
      {error && <ErrorState message={error} retry={() => void load()} />}
      {loading && <div className="student-surface student-loading" role="status">Đang tải khóa học…</div>}
      {!loading && !error && !items.length && (
        <div className="student-surface">
          <EmptyState
            icon={BookOpen}
            title="Chưa có khóa học"
            description="Hiện chưa có khóa học giáo viên nào được phê duyệt để hiển thị."
          />
        </div>
      )}
      {!loading && items.length > 0 && (
        <div className="student-course-grid">
          {items.map(course => (
            <article className="student-surface student-course-card" key={course.id}>
              <div className="student-course-head">
                <span className="student-section-icon"><BookOpen size={18} /></span>
                <strong>{new Intl.NumberFormat('vi-VN').format(course.priceVnd)} ₫</strong>
              </div>
              <h2>{course.title}</h2>
              <p className="student-muted">{course.subject || 'Toán học'} · Lớp {course.grade || '12'}</p>
              <p className="student-course-desc">{course.description || 'Chưa có mô tả.'}</p>
              <button
                type="button"
                className="cm-btn cm-btn-sm"
                disabled={detailLoading}
                onClick={() => void openDetail(course.id)}
              >
                Xem chi tiết
              </button>
            </article>
          ))}
        </div>
      )}
      {selected && (
        <div
          className="student-modal-backdrop"
          role="presentation"
          onClick={event => { if (event.target === event.currentTarget) setSelected(null) }}
        >
          <section className="student-surface student-ticket-detail" role="dialog" aria-modal="true" aria-labelledby="course-detail-title">
            <header>
              <div>
                <h2 id="course-detail-title">{selected.title}</h2>
                <p>{selected.subject || 'Toán học'} · Lớp {selected.grade || '12'} · Phát hành {fmtDate(selected.publishedAt)}</p>
              </div>
              <button type="button" className="cm-btn cm-btn-sm" aria-label="Đóng" onClick={() => setSelected(null)}>
                <X size={16} /> Đóng
              </button>
            </header>
            <p style={{ whiteSpace: 'pre-wrap' }}>{selected.description || 'Chưa có mô tả chi tiết.'}</p>
            <p><strong>Học phí:</strong> {new Intl.NumberFormat('vi-VN').format(selected.priceVnd)} ₫</p>
          </section>
        </div>
      )}
    </div>
  )
}
