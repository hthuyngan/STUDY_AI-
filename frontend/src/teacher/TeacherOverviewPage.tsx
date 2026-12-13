import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Bell, ClipboardCheck, RefreshCw, Users } from 'lucide-react'
import { contentRequest, expectArray } from '../content/contentApi'
import type { TeacherView } from './TeacherShell'
import { teacherStatusClass, teacherStatusLabel } from './teacherStatus'

interface CourseSummary {
  id: string
  title: string
  status: string
  studentCount: number
  activeAssignmentsCount: number
  atRiskStudentCount: number
}
interface AlertItem {
  id: string
  studentName: string
  className: string
  severity: string
  type: string
  message: string
  createdAt: string
  status: string
}
interface ScheduleEvent {
  id: string
  title: string
  classroomName: string
  scheduledAt: string
  kind: string
  status: string
}
interface SubmissionItem { id: string; status: string }

const number = (value: number) => new Intl.NumberFormat('vi-VN').format(value)
const dateTime = (value: string) => Number.isFinite(Date.parse(value))
  ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
  : 'Chưa có thời gian'

export default function TeacherOverviewPage({ onNavigate }: { onNavigate: (view: TeacherView) => void }) {
  const [courses, setCourses] = useState<CourseSummary[]>([])
  const [alerts, setAlerts] = useState<AlertItem[]>([])
  const [schedule, setSchedule] = useState<ScheduleEvent[]>([])
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const [courseRes, alertRes, scheduleRes, submissionRes] = await Promise.allSettled([
        contentRequest<{ items: CourseSummary[] }>('/api/v1/teacher/courses/summary', { signal }),
        contentRequest<unknown>('/api/v1/teacher/alerts', { signal }),
        contentRequest<unknown>('/api/v1/teacher/workspace/schedule', { signal }),
        contentRequest<unknown>('/api/v1/teacher/submissions', { signal }),
      ])
      if (signal?.aborted) return

      const errors: string[] = []
      const formatReason = (label: string, reason: unknown) => {
        const detail = reason instanceof Error ? reason.message : ''
        return detail ? `${label} (${detail})` : label
      }
      if (courseRes.status === 'fulfilled') {
        setCourses(expectArray<CourseSummary>(courseRes.value.items, 'khóa học'))
      } else if (!(courseRes.reason instanceof DOMException && courseRes.reason.name === 'AbortError')) {
        errors.push(formatReason('khóa học', courseRes.reason))
      }

      if (alertRes.status === 'fulfilled') {
        setAlerts(expectArray<AlertItem>(alertRes.value, 'cảnh báo học tập'))
      } else if (!(alertRes.reason instanceof DOMException && alertRes.reason.name === 'AbortError')) {
        errors.push(formatReason('cảnh báo học tập', alertRes.reason))
      }

      if (scheduleRes.status === 'fulfilled') {
        setSchedule(expectArray<ScheduleEvent>(scheduleRes.value, 'lịch giảng dạy'))
      } else if (!(scheduleRes.reason instanceof DOMException && scheduleRes.reason.name === 'AbortError')) {
        errors.push(formatReason('lịch giảng dạy', scheduleRes.reason))
      }

      if (submissionRes.status === 'fulfilled') {
        setSubmissions(expectArray<SubmissionItem>(submissionRes.value, 'bài nộp'))
      } else if (!(submissionRes.reason instanceof DOMException && submissionRes.reason.name === 'AbortError')) {
        errors.push(formatReason('bài nộp', submissionRes.reason))
      }

      if (errors.length > 0) {
        setError(`Không tải được dữ liệu: ${errors.join(', ')}.`)
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được dữ liệu tổng quan.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const students = courses.reduce((sum, course) => sum + (course.studentCount ?? 0), 0)
  const activeAssignments = courses.reduce((sum, course) => sum + (course.activeAssignmentsCount ?? 0), 0)
  const pendingGrading = submissions.filter(item => item.status.toLowerCase() !== 'graded').length
  const activeAlerts = alerts.filter(item => !['resolved', 'dismissed'].includes(item.status.toLowerCase()))
  const upcoming = useMemo(() => schedule
    .filter(item => Number.isFinite(Date.parse(item.scheduledAt)) && Date.parse(item.scheduledAt) >= Date.now())
    .sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt))
    .slice(0, 5), [schedule])
  const maxStudents = Math.max(1, ...courses.map(course => course.studentCount || 0))

  return <div className="teacher-page teacher-overview">
    <header className="cm-header">
      <div><h1>Tổng quan giảng dạy</h1><p>Các lớp, lịch sắp tới và bài nộp cần xem.</p></div>
      <button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}><RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới</button>
    </header>

    {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div><strong>Không tải được tổng quan</strong><div>{error}</div><button type="button" className="cm-btn cm-btn-sm" onClick={() => void load()}>Thử lại</button></div></div>}

    <section className="metrics content-metrics teacher-metrics" aria-label="Chỉ số giảng dạy" aria-busy={loading}>
      <button type="button" className="metric teacher-kpi-link" onClick={() => onNavigate('courses')}><div className="metric-label">Khóa học của tôi</div><div className="metric-value">{loading ? '—' : number(courses.length)}</div><p>Mở không gian khóa học</p></button>
      <div className="metric"><div className="metric-label">Học sinh đang học<Users size={17} /></div><div className="metric-value">{loading ? '—' : number(students)}</div><p>Tổng lượt đăng ký đang hoạt động</p></div>
      <button type="button" className="metric teacher-kpi-link" onClick={() => onNavigate('grading')}><div className="metric-label">Bài nộp chờ chấm<ClipboardCheck size={17} /></div><div className="metric-value">{loading ? '—' : number(pendingGrading)}</div><p>Từ danh sách bài nộp được phân quyền</p></button>
      <button type="button" className="metric teacher-kpi-link" onClick={() => onNavigate('assignments')}><div className="metric-label">Bài tập đang giao<Bell size={17} /></div><div className="metric-value">{loading ? '—' : number(activeAssignments)}</div><p>Đếm theo khóa học phụ trách</p></button>
    </section>

    <div className="cm-grid-2 teacher-section">
      <section className="cm-card" aria-busy={loading}>
        <div className="cm-card-title"><span>Học sinh theo khóa học</span><button type="button" className="cm-btn cm-btn-sm" onClick={() => onNavigate('courses')}>Mở khóa học</button></div>
        {loading ? <p className="content-inline-state">Đang tải danh sách khóa học…</p> : courses.length === 0 ? <p className="content-inline-state">Bạn chưa có khóa học.</p> : <div className="teacher-chart" role="list" aria-label="Sĩ số khóa học">
          {courses.map(course => <div className="teacher-chart-row" role="listitem" key={course.id}><span className="teacher-chart-name">{course.title}</span><span className="teacher-chart-track"><span style={{ width: `${(course.studentCount / maxStudents) * 100}%` }} /></span><strong className="teacher-chart-value">{number(course.studentCount)}</strong></div>)}
        </div>}
      </section>
      <section className="cm-card" aria-busy={loading}>
        <div className="cm-card-title"><span>Lịch sắp tới</span><button type="button" className="cm-btn cm-btn-sm" onClick={() => onNavigate('schedule')}>Mở lịch</button></div>
        {loading ? <p className="content-inline-state">Đang tải lịch…</p> : upcoming.length === 0 ? <p className="content-inline-state">Chưa có sự kiện sắp tới trong lịch.</p> : <div className="cm-table-wrap teacher-inner-table"><table className="cm-table"><thead><tr><th>Sự kiện</th><th>Khóa học</th><th>Thời gian</th></tr></thead><tbody>{upcoming.map(event => <tr key={`${event.kind}-${event.id}`}><td><strong>{event.title}</strong><small className="teacher-muted">{event.kind === 'assignment_due' ? 'Hạn nộp' : event.kind === 'exam_window' ? 'Kiểm tra' : event.kind}</small></td><td>{event.classroomName}</td><td>{dateTime(event.scheduledAt)}</td></tr>)}</tbody></table></div>}
      </section>
    </div>

    <section className="cm-card teacher-section" aria-busy={loading}>
      <div className="cm-card-title"><span>Cảnh báo học tập</span><div className="cm-actions"><span className="cm-badge cm-badge-warn">{loading ? '—' : number(activeAlerts.length)} đang mở</span><button type="button" className="cm-btn cm-btn-sm" onClick={() => onNavigate('analytics')}>Xem phân tích</button></div></div>
      {loading ? <p className="content-inline-state">Đang tải cảnh báo…</p> : activeAlerts.length === 0 ? <p className="content-inline-state">Không có cảnh báo cần xử lý.</p> : <div className="cm-table-wrap teacher-inner-table"><table className="cm-table"><thead><tr><th>Học sinh</th><th>Lớp</th><th>Nội dung</th><th>Mức độ</th><th>Trạng thái</th></tr></thead><tbody>{activeAlerts.slice(0, 6).map(alert => <tr key={alert.id}><td>{alert.studentName}</td><td>{alert.className}</td><td className="teacher-text-preview">{alert.message}</td><td>{teacherStatusLabel(alert.severity)}</td><td><span className={`cm-badge ${teacherStatusClass(alert.status)}`}>{teacherStatusLabel(alert.status)}</span></td></tr>)}</tbody></table></div>}
    </section>
  </div>
}
