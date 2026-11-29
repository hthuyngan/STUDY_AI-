import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, CalendarDays, RefreshCw } from 'lucide-react'
import { contentRequest, expectArray, expectPaged } from '../content/contentApi'

type ScheduleMode = 'day' | 'week' | 'month' | 'list'

interface ScheduleEvent {
  id: string
  title: string
  classroomId?: string
  classroomName?: string
  startTime?: string
  endTime?: string
  type?: string
}

interface ClassroomRef {
  id: string
  name: string
}

export default function TeacherSchedulePage() {
  const [mode, setMode] = useState<ScheduleMode>('list')
  const [classroomFilter, setClassroomFilter] = useState('')
  const [classrooms, setClassrooms] = useState<ClassroomRef[]>([])
  const [events, setEvents] = useState<ScheduleEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const [clsRes, schRes, assignRes] = await Promise.all([
        contentRequest<unknown>('/api/v1/teacher/classrooms', { signal }),
        contentRequest<unknown>('/api/v1/teacher/workspace/schedule', { signal }),
        contentRequest<unknown>('/api/v1/assignments', { signal }),
      ])
      setClassrooms(expectArray<ClassroomRef>(clsRes, 'lớp học'))
      const schEvents = expectArray<ScheduleEvent>(schRes, 'lịch giảng dạy')
      const assignItems = expectPaged<{ id: string; title: string; dueDate?: string; classroomId?: string }>(
        assignRes,
        'bài tập'
      ).items
      const existingIds = new Set(schEvents.map(e => e.id))
      const merged: ScheduleEvent[] = [
        ...schEvents,
        ...assignItems
          .filter(a => a.dueDate && !existingIds.has(a.id))
          .map(a => ({
            id: `due-${a.id}`,
            title: `Hạn nộp: ${a.title}`,
            classroomId: a.classroomId,
            startTime: a.dueDate,
            type: 'deadline',
          })),
      ]
      setEvents(merged)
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

  const filtered = classroomFilter
    ? events.filter(e => e.classroomId === classroomFilter)
    : events

  return (
    <div>
      <div className="cm-header">
        <div>
          <h1>Lịch giảng dạy</h1>
          <p>Theo dõi buổi học, lịch kiểm tra và hạn nộp bài theo lớp.</p>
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

      <div className="cm-toolbar" style={{ justifyContent: 'space-between' }}>
        <div className="cm-actions">
          {(['day', 'week', 'month', 'list'] as ScheduleMode[]).map(m => (
            <button
              key={m}
              type="button"
              className={`cm-btn cm-btn-sm ${mode === m ? 'cm-btn-primary' : ''}`}
              onClick={() => setMode(m)}
            >
              {m === 'day' ? 'Ngày' : m === 'week' ? 'Tuần' : m === 'month' ? 'Tháng' : 'Danh sách'}
            </button>
          ))}
        </div>
        <select
          className="cm-select"
          value={classroomFilter}
          onChange={e => setClassroomFilter(e.target.value)}
        >
          <option value="">Tất cả lớp học</option>
          {classrooms.map(c => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      <div className="cm-table-wrap">
        <table className="cm-table">
          <thead>
            <tr>
              <th>Sự kiện</th>
              <th>Loại</th>
              <th>Lớp</th>
              <th>Thời gian</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={4}>Đang tải lịch giảng dạy…</td></tr>
            ) : !filtered.length ? (
              <tr>
                <td colSpan={4}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#5c665f' }}>
                    <CalendarDays size={16} /> Chưa có sự kiện nào trong chế độ {mode}.
                  </div>
                </td>
              </tr>
            ) : (
              filtered.map(ev => (
                <tr key={ev.id}>
                  <td><strong>{ev.title}</strong></td>
                  <td><span className="cm-badge">{ev.type === 'deadline' ? 'Hạn nộp' : ev.type || 'Buổi học'}</span></td>
                  <td>{ev.classroomName || ev.classroomId || '—'}</td>
                  <td>{ev.startTime ? new Date(ev.startTime).toLocaleString('vi-VN') : '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
