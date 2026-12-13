import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react'
import { contentRequest, expectArray } from '../content/contentApi'
import { teacherStatusClass, teacherStatusLabel } from './teacherStatus'

type ScheduleMode = 'day' | 'week' | 'month' | 'list'
interface ScheduleEvent { id: string; title: string; classroomId: string; classroomName: string; scheduledAt: string; kind: string; status: string }
interface ClassroomRef { id?: string; classroomId?: string; name: string }

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
const startOfWeek = (date: Date) => {
  const result = startOfDay(date)
  result.setDate(result.getDate() - ((result.getDay() + 6) % 7))
  return result
}
const formatDate = (date: Date, options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' }) => new Intl.DateTimeFormat('vi-VN', options).format(date)
const formatTime = (value: string) => Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(new Date(value)) : '—'

export default function TeacherSchedulePage() {
  const [mode, setMode] = useState<ScheduleMode>('week')
  const [classroomFilter, setClassroomFilter] = useState('')
  const [classrooms, setClassrooms] = useState<ClassroomRef[]>([])
  const [events, setEvents] = useState<ScheduleEvent[]>([])
  const [referenceDate, setReferenceDate] = useState(() => startOfDay(new Date()))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const [classRes, scheduleRes] = await Promise.all([
        contentRequest<unknown>('/api/v1/teacher/classrooms', { signal }),
        contentRequest<unknown>('/api/v1/teacher/workspace/schedule', { signal }),
      ])
      setClassrooms(expectArray<ClassroomRef>(classRes, 'lớp giảng dạy').map(item => ({ id: item.id ?? item.classroomId ?? '', name: item.name })))
      setEvents(expectArray<ScheduleEvent>(scheduleRes, 'lịch giảng dạy'))
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được lịch giảng dạy.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const filteredEvents = useMemo(() => events
    .filter(event => !classroomFilter || event.classroomId === classroomFilter)
    .filter(event => Number.isFinite(Date.parse(event.scheduledAt)))
    .sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt)), [events, classroomFilter])

  const range = useMemo(() => {
    const begin = mode === 'day' ? startOfDay(referenceDate) : mode === 'week' ? startOfWeek(referenceDate) : startOfWeek(new Date(referenceDate.getFullYear(), referenceDate.getMonth(), 1))
    if (mode === 'day') return { begin, end: new Date(begin.getFullYear(), begin.getMonth(), begin.getDate() + 1) }
    if (mode === 'week') return { begin, end: new Date(begin.getFullYear(), begin.getMonth(), begin.getDate() + 7) }
    return { begin, end: new Date(startOfWeek(new Date(referenceDate.getFullYear(), referenceDate.getMonth() + 1, 1)).getTime() + 42 * 86400000) }
  }, [mode, referenceDate])

  const periodEvents = mode === 'list' ? filteredEvents : filteredEvents.filter(event => {
    const timestamp = Date.parse(event.scheduledAt)
    return mode === 'month'
      ? new Date(timestamp).getMonth() === referenceDate.getMonth() && new Date(timestamp).getFullYear() === referenceDate.getFullYear()
      : timestamp >= range.begin.getTime() && timestamp < range.end.getTime()
  })

  const calendarDays = useMemo(() => {
    const begin = mode === 'day' ? startOfDay(referenceDate) : mode === 'week' ? startOfWeek(referenceDate) : startOfWeek(new Date(referenceDate.getFullYear(), referenceDate.getMonth(), 1))
    const count = mode === 'day' ? 1 : mode === 'week' ? 7 : 42
    return Array.from({ length: count }, (_, index) => {
      const date = new Date(begin)
      date.setDate(begin.getDate() + index)
      return date
    })
  }, [mode, referenceDate])

  const title = mode === 'day' ? formatDate(referenceDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : mode === 'week' ? `${formatDate(range.begin, { day: 'numeric', month: 'short' })} – ${formatDate(new Date(range.end.getTime() - 86400000), { day: 'numeric', month: 'short', year: 'numeric' })}`
      : formatDate(referenceDate, { month: 'long', year: 'numeric' })

  const moveRange = (direction: number) => {
    setReferenceDate(current => {
      if (mode === 'month') return new Date(current.getFullYear(), current.getMonth() + direction, 1)
      const next = new Date(current)
      next.setDate(next.getDate() + (mode === 'day' ? direction : direction * 7))
      return next
    })
  }

  return <div className="teacher-page teacher-schedule">
    <header className="cm-header"><div><h1>Lịch giảng dạy</h1><p>Lịch kiểm tra và hạn nộp được đồng bộ từ lớp và khóa học bạn phụ trách.</p></div><button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}><RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới</button></header>
    {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div><strong>Không tải được lịch</strong><div>{error}</div><button type="button" className="cm-btn cm-btn-sm" onClick={() => void load()}>Thử lại</button></div></div>}
    <section className="cm-card" aria-busy={loading}>
      <div className="teacher-calendar-toolbar">
        <div className="cm-actions" role="tablist" aria-label="Chế độ xem lịch">
          {(['day', 'week', 'month', 'list'] as ScheduleMode[]).map(item => <button key={item} type="button" role="tab" aria-selected={mode === item} className={`cm-btn cm-btn-sm ${mode === item ? 'cm-btn-primary' : ''}`} onClick={() => setMode(item)}>{item === 'day' ? 'Ngày' : item === 'week' ? 'Tuần' : item === 'month' ? 'Tháng' : 'Danh sách'}</button>)}
        </div>
        <select className="cm-select" aria-label="Lọc theo lớp" value={classroomFilter} onChange={event => setClassroomFilter(event.target.value)}><option value="">Tất cả lớp</option>{classrooms.map(cls => <option key={cls.id} value={cls.id}>{cls.name}</option>)}</select>
      </div>
      <div className="teacher-calendar-toolbar">
        {mode === 'list' ? <span /> : <div className="teacher-calendar-nav"><button type="button" className="cm-btn cm-btn-sm" aria-label="Khoảng trước" onClick={() => moveRange(-1)}><ChevronLeft size={16} /></button><button type="button" className="cm-btn cm-btn-sm" onClick={() => setReferenceDate(startOfDay(new Date()))}>Hôm nay</button><button type="button" className="cm-btn cm-btn-sm" aria-label="Khoảng sau" onClick={() => moveRange(1)}><ChevronRight size={16} /></button></div>}
        <h2 className="teacher-calendar-title">{mode === 'list' ? 'Tất cả sự kiện' : title}</h2><span className="cm-badge">{loading ? '—' : `${periodEvents.length} sự kiện`}</span>
      </div>
      {loading ? <p className="content-inline-state">Đang tải sự kiện…</p> : mode === 'list' ? (
        !filteredEvents.length ? <p className="content-inline-state">Chưa có mốc khóa học, lịch kiểm tra hoặc hạn nộp trong phạm vi này.</p> : <div className="cm-table-wrap"><table className="cm-table"><thead><tr><th>Sự kiện</th><th>Lớp / khóa học</th><th>Thời gian</th><th>Trạng thái</th></tr></thead><tbody>{filteredEvents.map(event => <tr key={`${event.kind}-${event.id}`}><td><strong>{event.title}</strong><small className="teacher-muted">{event.kind === 'assignment_due' ? 'Hạn nộp bài tập' : event.kind === 'exam_window' ? 'Lịch kiểm tra' : event.kind === 'course_start' ? 'Bắt đầu giảng dạy' : event.kind === 'course_end' ? 'Kết thúc khóa học' : event.kind}</small></td><td>{event.classroomName}</td><td>{formatDate(new Date(event.scheduledAt), { dateStyle: 'medium', timeStyle: 'short' })}</td><td><span className={`cm-badge ${teacherStatusClass(event.status)}`}>{teacherStatusLabel(event.status)}</span></td></tr>)}</tbody></table></div>
      ) : (
        <>
          {mode !== 'day' && <div className="teacher-calendar-grid" role="grid" aria-label="Lịch theo tuần hoặc tháng"><div className="teacher-calendar-head">Thứ 2</div><div className="teacher-calendar-head">Thứ 3</div><div className="teacher-calendar-head">Thứ 4</div><div className="teacher-calendar-head">Thứ 5</div><div className="teacher-calendar-head">Thứ 6</div><div className="teacher-calendar-head">Thứ 7</div><div className="teacher-calendar-head">Chủ nhật</div></div>}
          <div className={`teacher-calendar-grid ${mode === 'day' ? 'is-day-view' : ''}`} role="grid" aria-label={title}>
            {calendarDays.map(date => {
              const dayEvents = periodEvents.filter(event => dayKey(new Date(event.scheduledAt)) === dayKey(date))
              const outside = mode === 'month' && date.getMonth() !== referenceDate.getMonth()
              const today = dayKey(date) === dayKey(new Date())
              return <section key={dayKey(date)} className={`teacher-calendar-day ${outside ? 'is-outside' : ''} ${today ? 'is-today' : ''}`} role="gridcell" aria-label={`${formatDate(date)}: ${dayEvents.length} sự kiện`}>
                <strong className="teacher-calendar-day-number">{formatDate(date, { day: 'numeric', ...(mode === 'day' ? { weekday: 'long', month: 'long', year: 'numeric' } : {}) })}</strong>
                {dayEvents.length === 0 ? <span className="teacher-calendar-empty">Không có sự kiện</span> : dayEvents.map(event => <span className="teacher-calendar-event" key={`${event.kind}-${event.id}`} title={`${event.title} · ${event.classroomName}`}><time>{formatTime(event.scheduledAt)}</time>{event.title}<small>{event.classroomName}</small></span>)}
              </section>
            })}
          </div>
          {periodEvents.length === 0 && <p className="content-inline-state">Không có sự kiện trong khoảng thời gian đang chọn.</p>}
        </>
      )}
    </section>
  </div>
}
