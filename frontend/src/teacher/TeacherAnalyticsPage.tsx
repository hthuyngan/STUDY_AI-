import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, BarChart3, RefreshCw } from 'lucide-react'
import { contentRequest } from '../content/contentApi'

interface Course { id: string; title: string; status: string }
interface Analytics {
  courseId: string; title: string; status: string; enrolledStudents: number; activeAssignments: number
  assignmentsWithSubmissions: number; submissionsAwaitingGrade: number; gradedSubmissions: number
  averagePublishedScore: number | null; publishedExams: number
}
const fmt = (value: number) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(value)

export default function TeacherAnalyticsPage({ onOpenSubmissions, onOpenGrades, initialCourseId }: { onOpenSubmissions?: (courseId: string) => void; onOpenGrades?: (courseId: string) => void; initialCourseId?: string }) {
  const [courses, setCourses] = useState<Course[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [analytics, setAnalytics] = useState<Analytics | null>(null)
  const [coursesLoading, setCoursesLoading] = useState(true)
  const [analyticsLoading, setAnalyticsLoading] = useState(false)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  const loadCourses = useCallback(async (signal?: AbortSignal) => {
    setCoursesLoading(true); setError('')
    try {
      const result = await contentRequest<{ items: Course[] }>('/api/v1/teacher/courses', { signal })
      setCourses(result.items)
      setSelectedId(current => {
        if (initialCourseId && result.items.some(course => course.id === initialCourseId)) return initialCourseId
        return result.items.some(course => course.id === current) ? current : result.items[0]?.id ?? ''
      })
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return
      setError(reason instanceof Error ? reason.message : 'Không tải được khóa học.')
    } finally { if (!signal?.aborted) setCoursesLoading(false) }
  }, [initialCourseId])

  useEffect(() => { const controller = new AbortController(); void loadCourses(controller.signal); return () => controller.abort() }, [loadCourses])
  useEffect(() => {
    if (!selectedId) { setAnalytics(null); setAnalyticsLoading(false); return }
    const controller = new AbortController()
    setAnalyticsLoading(true); setError('')
    void contentRequest<Analytics>(`/api/v1/teacher/courses/${encodeURIComponent(selectedId)}/analytics`, { signal: controller.signal })
      .then(setAnalytics)
      .catch(reason => { if (!(reason instanceof DOMException && reason.name === 'AbortError')) setError(reason instanceof Error ? reason.message : 'Không tải được phân tích khóa học.') })
      .finally(() => { if (!controller.signal.aborted) setAnalyticsLoading(false) })
    return () => controller.abort()
  }, [selectedId, reload])

  const refresh = () => { if (selectedId) setReload(value => value + 1); else void loadCourses() }
  const loading = coursesLoading || analyticsLoading

  return <div className="teacher-page teacher-analytics">
    <header className="cm-header"><div><h1>Phân tích khóa học</h1><p>Số liệu được tổng hợp từ đăng ký, bài tập, bài nộp và đề đã phát hành trong khóa học.</p></div><div className="cm-actions"><select className="cm-select" aria-label="Chọn khóa học phân tích" value={selectedId} onChange={event => setSelectedId(event.target.value)} disabled={!courses.length}><option value="">Chọn khóa học</option>{courses.map(course => <option key={course.id} value={course.id}>{course.title}</option>)}</select><button type="button" className="cm-btn" onClick={refresh} disabled={loading}><RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới</button></div></header>
    {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div><strong>Không tải được phân tích</strong><div>{error}</div><button type="button" className="cm-btn cm-btn-sm" onClick={refresh}>Thử lại</button></div></div>}
    {loading && <p className="content-inline-state" role="status">Đang tải dữ liệu khóa học…</p>}
    {!loading && !error && !courses.length && <section className="cm-card content-inline-state"><BarChart3 size={20} />Bạn chưa có khóa học để phân tích.</section>}
    {!loading && !error && analytics && <>
      <section className="metrics content-metrics" aria-label={`Chỉ số ${analytics.title}`}>
        <article className="metric"><span className="metric-label">Học sinh đang đăng ký</span><strong className="metric-value">{fmt(analytics.enrolledStudents)}</strong><p>Trạng thái đăng ký đang học hoặc đã quyết toán</p></article>
        <article className="metric"><span className="metric-label">Bài tập đang giao</span><strong className="metric-value">{fmt(analytics.activeAssignments)}</strong><p>{fmt(analytics.assignmentsWithSubmissions)} bài đã có bài nộp</p></article>
        <article className="metric"><span className="metric-label">Bài nộp chờ chấm</span><strong className="metric-value">{fmt(analytics.submissionsAwaitingGrade)}</strong><p>{fmt(analytics.gradedSubmissions)} bài đã chấm</p></article>
        <article className="metric"><span className="metric-label">Điểm trung bình đã công bố</span><strong className="metric-value">{analytics.averagePublishedScore == null ? '—' : fmt(analytics.averagePublishedScore)}</strong><p>Trên các bài đã chấm</p></article>
      </section>
      <section className="cm-card teacher-section teacher-analytics-progress" aria-labelledby="teacher-progress-title">
        <div className="cm-card-title"><span id="teacher-progress-title">Tiến độ đánh giá</span></div>
        <div className="teacher-progress-row"><div><strong>Bài tập đã có bài nộp</strong><span>{fmt(analytics.assignmentsWithSubmissions)} / {fmt(analytics.activeAssignments)} bài đang giao</span></div><progress aria-label="Bài tập đang giao đã có bài nộp" max={Math.max(analytics.activeAssignments, 1)} value={Math.min(analytics.assignmentsWithSubmissions, analytics.activeAssignments)} /></div>
        <div className="teacher-progress-row"><div><strong>Bài nộp đã chấm</strong><span>{fmt(analytics.gradedSubmissions)} đã chấm · {fmt(analytics.submissionsAwaitingGrade)} chờ chấm</span></div><progress aria-label="Tỷ lệ bài nộp đã chấm" max={Math.max(analytics.gradedSubmissions + analytics.submissionsAwaitingGrade, 1)} value={analytics.gradedSubmissions} /></div>
        <p className="teacher-muted">Số liệu phản ánh các bài trong khóa học đã chọn; không bao gồm bản nháp của học viên.</p>
      </section>
      <section className="cm-card teacher-section"><div className="cm-card-title"><span>Kiểm tra</span><span className="cm-badge">{fmt(analytics.publishedExams)} đề đã phát hành</span></div><p className="content-inline-state">Dữ liệu chỉ tính trong khóa học <strong>{analytics.title}</strong>. Mở mục “Bài tập và kiểm tra” để xem từng bài nộp, chấm điểm và công bố kết quả.</p></section>
      <section className="cm-card teacher-section" aria-labelledby="teacher-next-action"><div className="cm-card-title"><span id="teacher-next-action">Việc cần làm</span></div><p>{analytics.submissionsAwaitingGrade > 0 ? `Có ${fmt(analytics.submissionsAwaitingGrade)} bài nộp đang chờ chấm trong khóa học này.` : 'Hiện không có bài nộp nào chờ chấm trong khóa học này.'}</p><div className="cm-actions">{analytics.submissionsAwaitingGrade > 0 && onOpenSubmissions && <button type="button" className="cm-btn cm-btn-primary" onClick={() => onOpenSubmissions(analytics.courseId)}>Xem bài nộp chờ chấm</button>}{analytics.gradedSubmissions > 0 && onOpenGrades && <button type="button" className="cm-btn" onClick={() => onOpenGrades(analytics.courseId)}>Xem điểm đã chấm</button>}</div></section>
    </>}
  </div>
}
