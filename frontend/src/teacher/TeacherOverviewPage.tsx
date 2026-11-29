import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Bell, CalendarDays, ClipboardCheck, RefreshCw, School, Users } from 'lucide-react'
import { contentRequest, expectArray, expectPaged } from '../content/contentApi'
import type { TeacherView } from './TeacherShell'

interface ClassroomSummary {
  id: string
  name: string
  studentCount?: number
  activeStudents?: number
  status?: string
}

interface AlertItem {
  id: string
  title?: string
  message?: string
  severity?: string
  status?: string
  createdAt?: string
}

interface ScheduleEvent {
  id: string
  title: string
  classroomName?: string
  startTime?: string
  type?: string
}

interface SubmissionItem {
  id: string
  studentName?: string
  assignmentTitle?: string
  status?: string
}

export default function TeacherOverviewPage({ onNavigate }: { onNavigate: (view: TeacherView) => void }) {
  const [classrooms, setClassrooms] = useState<ClassroomSummary[]>([])
  const [alerts, setAlerts] = useState<AlertItem[]>([])
  const [schedule, setSchedule] = useState<ScheduleEvent[]>([])
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const [clsRes, alertRes, schRes, subRes] = await Promise.all([
        contentRequest<unknown>('/api/v1/teacher/classrooms', { signal }),
        contentRequest<unknown>('/api/v1/teacher/alerts', { signal }),
        contentRequest<unknown>('/api/v1/teacher/workspace/schedule', { signal }),
        contentRequest<unknown>('/api/v1/teacher/submissions', { signal }),
      ])
      setClassrooms(expectArray<ClassroomSummary>(clsRes, 'lớp học'))
      setAlerts(expectArray<AlertItem>(alertRes, 'cảnh báo'))
      setSchedule(expectArray<ScheduleEvent>(schRes, 'lịch giảng dạy'))
      setSubmissions(expectPaged<SubmissionItem>(subRes, 'bài nộp').items)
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

  const totalStudents = classrooms.reduce((sum, c) => sum + (c.studentCount ?? 0), 0)
  const pendingGrading = submissions.filter(s => s.status !== 'graded').length
  const maxStudents = Math.max(1, ...classrooms.map(c => c.studentCount ?? 0))

  return (
    <div>
      <div className="cm-header">
        <div>
          <h1>Tổng quan giảng dạy</h1>
          <p>Theo dõi lớp phụ trách, lịch dạy sắp tới, bài nộp chờ chấm và cảnh báo học tập.</p>
        </div>
        <div className="cm-actions">
          <button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới
          </button>
        </div>
      </div>

      {error && (
        <div className="cm-alert cm-alert-error" role="alert">
          <AlertTriangle size={18} />
          <div>{error}</div>
        </div>
      )}

      <div className="cm-grid-4">
        <div className="cm-kpi" onClick={() => onNavigate('classrooms')} style={{ cursor: 'pointer' }}>
          <div className="cm-kpi-label"><School size={15} /> Lớp phụ trách</div>
          <div className="cm-kpi-value">{loading ? '—' : classrooms.length}</div>
          <div className="cm-kpi-sub">Xem danh sách lớp</div>
        </div>
        <div className="cm-kpi">
          <div className="cm-kpi-label"><Users size={15} /> Tổng học sinh</div>
          <div className="cm-kpi-value">{loading ? '—' : totalStudents}</div>
          <div className="cm-kpi-sub">Trong các lớp được phân công</div>
        </div>
        <div className="cm-kpi" onClick={() => onNavigate('grading')} style={{ cursor: 'pointer' }}>
          <div className="cm-kpi-label"><ClipboardCheck size={15} /> Bài chờ chấm</div>
          <div className="cm-kpi-value">{loading ? '—' : pendingGrading}</div>
          <div className="cm-kpi-sub">Tổng bài nộp: {loading ? '—' : submissions.length}</div>
        </div>
        <div className="cm-kpi" onClick={() => onNavigate('schedule')} style={{ cursor: 'pointer' }}>
          <div className="cm-kpi-label"><CalendarDays size={15} /> Sự kiện sắp tới</div>
          <div className="cm-kpi-value">{loading ? '—' : schedule.length}</div>
          <div className="cm-kpi-sub">Mở lịch giảng dạy</div>
        </div>
      </div>

      <div className="cm-grid-2" style={{ marginBottom: 16 }}>
        <section className="cm-card">
          <div className="cm-header" style={{ marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: '1rem' }}>Sĩ số theo lớp</h2>
            <button type="button" className="cm-btn cm-btn-sm" onClick={() => onNavigate('classrooms')}>Chi tiết</button>
          </div>
          {loading ? (
            <p style={{ color: '#5c665f', fontSize: '0.875rem' }}>Đang tải…</p>
          ) : !classrooms.length ? (
            <p style={{ color: '#5c665f', fontSize: '0.875rem' }}>Chưa có lớp học nào được phân công.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {classrooms.map(c => {
                const count = c.studentCount ?? 0
                return (
                  <div key={c.id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: 4 }}>
                      <span>{c.name}</span>
                      <strong>{count} HS</strong>
                    </div>
                    <div style={{ height: 8, background: '#eef0ea', borderRadius: 4, overflow: 'hidden' }}>
                      <div style={{ width: `${(count / maxStudents) * 100}%`, height: '100%', background: '#52634b' }} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section className="cm-card">
          <div className="cm-header" style={{ marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: '1rem' }}>Lịch giảng dạy gần nhất</h2>
            <button type="button" className="cm-btn cm-btn-sm" onClick={() => onNavigate('schedule')}>Xem lịch</button>
          </div>
          {loading ? (
            <p style={{ color: '#5c665f', fontSize: '0.875rem' }}>Đang tải…</p>
          ) : !schedule.length ? (
            <p style={{ color: '#5c665f', fontSize: '0.875rem' }}>Chưa có sự kiện lịch nào.</p>
          ) : (
            <div className="cm-table-wrap">
              <table className="cm-table">
                <thead><tr><th>Sự kiện</th><th>Lớp</th><th>Thời gian</th></tr></thead>
                <tbody>
                  {schedule.slice(0, 5).map(ev => (
                    <tr key={ev.id}>
                      <td>{ev.title}</td>
                      <td>{ev.classroomName || '—'}</td>
                      <td>{ev.startTime ? new Date(ev.startTime).toLocaleString('vi-VN') : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <section className="cm-card">
        <div className="cm-header" style={{ marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Bell size={16} /> Cảnh báo học tập ({alerts.length})
          </h2>
          <button type="button" className="cm-btn cm-btn-sm" onClick={() => onNavigate('analytics')}>Phân tích</button>
        </div>
        {loading ? (
          <p style={{ color: '#5c665f', fontSize: '0.875rem' }}>Đang tải cảnh báo…</p>
        ) : !alerts.length ? (
          <p style={{ color: '#5c665f', fontSize: '0.875rem' }}>Không có cảnh báo nào.</p>
        ) : (
          <div className="cm-table-wrap">
            <table className="cm-table">
              <thead><tr><th>Nội dung</th><th>Mức độ</th><th>Trạng thái</th></tr></thead>
              <tbody>
                {alerts.slice(0, 6).map(a => (
                  <tr key={a.id}>
                    <td>{a.title || a.message || a.id}</td>
                    <td><span className="cm-badge cm-badge-warn">{a.severity || 'info'}</span></td>
                    <td><span className="cm-badge">{a.status || 'open'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
