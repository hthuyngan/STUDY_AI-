import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, Archive, ArrowRightLeft, Bell, BookOpen, Check, Edit3, Plus, RefreshCw, RotateCcw, School, Search, Trash2, UserPlus, Users, X } from 'lucide-react'
import { contentRequest, expectArray } from '../content/contentApi'
import { teacherStatusClass, teacherStatusLabel } from './teacherStatus'
import { useTeacherModalLock } from './useTeacherModalLock'

interface ClassroomItem {
  id: string; name: string; description?: string; code?: string; grade?: string; subject?: string
  room?: string; academicYear?: string; studentCount: number; assignmentCount: number; status: string
}
interface StudentItem { id: string; studentId: string; studentName: string; studentEmail?: string; studentGrade?: string; enrolledAt: string }
interface AssignmentItem { id: string; title: string; dueDate: string; status: string; submissionsCount: number; totalStudents: number }
interface AnnouncementItem { id: string; classroomId: string; title: string; body: string; isPinned: boolean; createdAt: string }
interface ActivityItem { id: string; action: string; detail: string; timestamp: string; actor: string }
interface StudentDetail {
  student: { id: string; name: string; code: string; email: string; progress: number; averageScore: number; lastActive: string }
  overallProgress: number; averageAssessmentScore: number
  recentLessons: { id: string; title: string; progress: number; lastActive: string }[]
  assessmentAttempts: { id: string; title: string; score: number; passed: boolean; date: string }[]
  weakAreas: string[]
}
type ClassTab = 'overview' | 'students' | 'assignments' | 'announcements'
type ClassroomForm = Pick<ClassroomItem, 'name' | 'description' | 'code' | 'grade' | 'subject' | 'room' | 'academicYear'>
const blankClassroomForm: ClassroomForm = { name: '', description: '', code: '', grade: '12', subject: 'Toán học', room: '', academicYear: '2025 - 2026' }
const displayDate = (value?: string) => value && Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'

export default function TeacherClassroomsPage() {
  const [classrooms, setClassrooms] = useState<ClassroomItem[]>([])
  const [selected, setSelected] = useState<ClassroomItem | null>(null)
  const [tab, setTab] = useState<ClassTab>('overview')
  const [students, setStudents] = useState<StudentItem[]>([])
  const [assignments, setAssignments] = useState<AssignmentItem[]>([])
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([])
  const [activities, setActivities] = useState<ActivityItem[]>([])
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [studentQuery, setStudentQuery] = useState('')
  const [editOpen, setEditOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [classForm, setClassForm] = useState<ClassroomForm>(blankClassroomForm)
  const [annTitle, setAnnTitle] = useState('')
  const [annBody, setAnnBody] = useState('')
  const [studentDetail, setStudentDetail] = useState<StudentDetail | null>(null)
  const [studentDetailLoading, setStudentDetailLoading] = useState(false)
  const [enrollEmail, setEnrollEmail] = useState('')
  const [confirmRemoveStudentId, setConfirmRemoveStudentId] = useState<string | null>(null)
  const [transferTarget, setTransferTarget] = useState<{ studentId: string; studentName: string } | null>(null)
  const [transferTargetClassId, setTransferTargetClassId] = useState('')
  const [confirmArchive, setConfirmArchive] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<ClassroomItem | null>(null)
  const detailRequest = useRef<AbortController | null>(null)
  const studentRequest = useRef<AbortController | null>(null)
  const detailSequence = useRef(0)
  const studentSequence = useRef(0)
  useTeacherModalLock(editOpen || studentDetailLoading || studentDetail !== null || transferTarget !== null || deleteTarget !== null, () => {
    if (pending) return
    if (editOpen) setEditOpen(false)
    if (transferTarget) setTransferTarget(null)
    if (deleteTarget) setDeleteTarget(null)
    if (!studentDetailLoading && studentDetail) setStudentDetail(null)
  })

  useEffect(() => () => {
    detailRequest.current?.abort()
    studentRequest.current?.abort()
    detailSequence.current += 1
    studentSequence.current += 1
  }, [])

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      setClassrooms(expectArray<ClassroomItem>(await contentRequest<unknown>('/api/v1/classrooms', { signal }), 'lớp học'))
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được danh sách lớp học.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const loadClassroomDetail = async (cls: ClassroomItem) => {
    detailRequest.current?.abort()
    const controller = new AbortController()
    detailRequest.current = controller
    const sequence = ++detailSequence.current
    setDetailsLoading(true)
    setError(null)
    setStudents([])
    setAssignments([])
    setAnnouncements([])
    setActivities([])
    try {
      const queryString = new URLSearchParams({ classroomId: cls.id }).toString()
      const [studentRes, assignmentRes, announcementRes, activityRes] = await Promise.all([
        contentRequest<unknown>(`/api/v1/classrooms/${encodeURIComponent(cls.id)}/students`, { signal: controller.signal }),
        contentRequest<unknown>(`/api/v1/classrooms/${encodeURIComponent(cls.id)}/assignments`, { signal: controller.signal }),
        contentRequest<unknown>(`/api/v1/teacher/workspace/announcements?${queryString}`, { signal: controller.signal }),
        contentRequest<unknown>(`/api/v1/classrooms/${encodeURIComponent(cls.id)}/activities`, { signal: controller.signal }),
      ])
      if (controller.signal.aborted || sequence !== detailSequence.current) return
      setStudents(expectArray<StudentItem>(studentRes, 'danh sách học sinh'))
      setAssignments(expectArray<AssignmentItem>(assignmentRes, 'bài tập trong lớp'))
      setAnnouncements(expectArray<AnnouncementItem>(announcementRes, 'thông báo lớp'))
      setActivities(expectArray<ActivityItem>(activityRes, 'hoạt động lớp'))
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError') && sequence === detailSequence.current) setError(err instanceof Error ? err.message : 'Không tải được chi tiết lớp học.')
    } finally {
      if (sequence === detailSequence.current) setDetailsLoading(false)
    }
  }

  const openClassroom = async (cls: ClassroomItem) => {
    setSelected(cls)
    setTab('overview')
    setNotice(null)
    setConfirmArchive(false)
    setConfirmRemoveStudentId(null)
    setEnrollEmail('')
    await loadClassroomDetail(cls)
  }

  const openCreate = () => {
    setEditingId(null)
    setClassForm(blankClassroomForm)
    setEditOpen(true)
  }

  const openEdit = () => {
    if (!selected) return
    setEditingId(selected.id)
    setClassForm({ name: selected.name, description: selected.description ?? '', code: selected.code ?? '', grade: selected.grade ?? '', subject: selected.subject ?? '', room: selected.room ?? '', academicYear: selected.academicYear ?? '' })
    setEditOpen(true)
  }

  const saveClassroom = async () => {
    if (!classForm.name.trim() || pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      const body = Object.fromEntries(Object.entries(classForm).map(([key, value]) => [key, value.trim() || null]))
      if (editingId) {
        const updated = await contentRequest<ClassroomItem>(`/api/v1/classrooms/${encodeURIComponent(editingId)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        setNotice('Đã cập nhật thông tin lớp học.')
        setEditOpen(false)
        await load()
        if (selected && selected.id === editingId) {
          setSelected(updated)
          await loadClassroomDetail(updated)
        }
      } else {
        await contentRequest<ClassroomItem>('/api/v1/classrooms', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        setNotice('Đã tạo lớp học.')
        setEditOpen(false)
        await load()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu thông tin lớp học.')
    } finally {
      setPending(false)
    }
  }

  const toggleArchiveClassroom = async () => {
    if (!selected || pending) return
    const nextStatus = selected.status === 'archived' ? 'active' : 'archived'
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await contentRequest<ClassroomItem>(`/api/v1/classrooms/${encodeURIComponent(selected.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      })
      setConfirmArchive(false)
      setSelected(updated)
      setNotice(nextStatus === 'archived' ? 'Đã lưu trữ lớp học (giữ nguyên toàn bộ lịch sử).' : 'Đã khôi phục lớp học.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái lớp học.')
    } finally {
      setPending(false)
    }
  }

  const enrollStudent = async () => {
    if (!selected || !enrollEmail.trim() || pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/classrooms/${encodeURIComponent(selected.id)}/students`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentEmail: enrollEmail.trim() }),
      })
      setEnrollEmail('')
      setNotice('Đã ghi danh học sinh vào lớp.')
      await Promise.all([load(), loadClassroomDetail(selected)])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể ghi danh học sinh.')
    } finally {
      setPending(false)
    }
  }

  const removeStudent = async (studentId: string) => {
    if (!selected || pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/classrooms/${encodeURIComponent(selected.id)}/students/${encodeURIComponent(studentId)}`, {
        method: 'DELETE',
      })
      setConfirmRemoveStudentId(null)
      setNotice('Đã gỡ học sinh khỏi danh sách lớp (lịch sử học tập vẫn được giữ nguyên).')
      await Promise.all([load(), loadClassroomDetail(selected)])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gỡ học sinh khỏi lớp.')
    } finally {
      setPending(false)
    }
  }

  const openTransferStudent = (student: StudentItem) => {
    const otherClasses = classrooms.filter(c => c.id !== selected?.id && c.status === 'active')
    setTransferTarget({ studentId: student.studentId, studentName: student.studentName })
    setTransferTargetClassId(otherClasses[0]?.id ?? '')
  }

  const submitTransferStudent = async () => {
    if (!selected || !transferTarget || !transferTargetClassId || pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/classrooms/${encodeURIComponent(transferTargetClassId)}/transfer-student`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId: transferTarget.studentId, sourceClassroomId: selected.id }),
      })
      setTransferTarget(null)
      setTransferTargetClassId('')
      setNotice('Đã chuyển học sinh sang lớp mới.')
      await Promise.all([load(), loadClassroomDetail(selected)])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể chuyển lớp cho học sinh.')
    } finally {
      setPending(false)
    }
  }

  const postAnnouncement = async () => {
    if (!selected || !annTitle.trim() || !annBody.trim() || pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest('/api/v1/teacher/workspace/announcements', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ classroomId: selected.id, title: annTitle.trim(), body: annBody.trim() }),
      })
      setAnnTitle('')
      setAnnBody('')
      setNotice('Đã đăng thông báo lớp học.')
      await loadClassroomDetail(selected)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đăng thông báo.')
    } finally {
      setPending(false)
    }
  }

  const openStudentDetail = async (studentId: string) => {
    studentRequest.current?.abort()
    const controller = new AbortController()
    studentRequest.current = controller
    const sequence = ++studentSequence.current
    setStudentDetail(null)
    setStudentDetailLoading(true)
    setError(null)
    try {
      if (!selected) return
      const scope = new URLSearchParams({ classroomId: selected.id })
      const detail = await contentRequest<StudentDetail>(`/api/v1/teacher/students/${encodeURIComponent(studentId)}/academic-detail?${scope}`, { signal: controller.signal })
      if (!controller.signal.aborted && sequence === studentSequence.current) setStudentDetail(detail)
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError') && sequence === studentSequence.current) setError(err instanceof Error ? err.message : 'Không tải được thông tin học tập của học sinh.')
    } finally {
      if (sequence === studentSequence.current) setStudentDetailLoading(false)
    }
  }

  const requestDeleteClassroom = (cls: ClassroomItem) => {
    setError(null)
    setNotice(null)
    if (cls.studentCount > 0) {
      setError('Lớp học đã có học sinh tham gia nên không thể xóa.')
      return
    }
    setDeleteTarget(cls)
  }

  const confirmDeleteClassroom = async () => {
    if (pending || !deleteTarget) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/classrooms/${encodeURIComponent(deleteTarget.id)}`, { method: 'DELETE' })
      setNotice('Xóa lớp học thành công')
      setDeleteTarget(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa lớp học.')
      setDeleteTarget(null)
    } finally {
      setPending(false)
    }
  }

  const filteredClassrooms = useMemo(() => classrooms.filter(cls =>
    (statusFilter === 'all' || cls.status === statusFilter) && `${cls.name} ${cls.code ?? ''} ${cls.subject ?? ''}`.toLowerCase().includes(query.toLowerCase().trim())
  ), [classrooms, query, statusFilter])
  const filteredStudents = useMemo(() => students.filter(student =>
    `${student.studentName} ${student.studentEmail ?? ''} ${student.studentId}`.toLowerCase().includes(studentQuery.toLowerCase().trim())
  ), [students, studentQuery])

  return <div className="teacher-page teacher-classrooms">
    <header className="cm-header"><div><h1>{selected ? selected.name : 'Lớp học'}</h1><p>{selected ? selected.description || 'Thông tin và hoạt động của lớp được phân công.' : 'Danh sách lớp thuộc phạm vi phụ trách của bạn.'}</p></div>
      <div className="cm-actions">{selected ? <>
        <button type="button" className="cm-btn" onClick={() => { setSelected(null); setStudentDetail(null); setConfirmArchive(false); setNotice(null); setError(null) }}>Quay lại danh sách</button>
        {selected.status === 'archived'
          ? <button type="button" className="cm-btn" disabled={pending} onClick={() => void toggleArchiveClassroom()}><RotateCcw size={15} /> Khôi phục lớp</button>
          : confirmArchive
            ? <><button type="button" className="cm-btn cm-btn-danger" disabled={pending} onClick={() => void toggleArchiveClassroom()}>Xác nhận lưu trữ</button><button type="button" className="cm-btn" disabled={pending} onClick={() => setConfirmArchive(false)}>Huỷ</button></>
            : <button type="button" className="cm-btn" disabled={pending} onClick={() => setConfirmArchive(true)}><Archive size={15} /> Lưu trữ lớp</button>}
        <button type="button" className="cm-btn cm-btn-primary" onClick={openEdit}><Edit3 size={15} /> Chỉnh sửa lớp</button>
      </> : <><button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}><RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới</button><button type="button" className="cm-btn cm-btn-primary" onClick={openCreate}><Plus size={16} /> Tạo lớp</button></>}</div>
    </header>
    {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div><strong>Không thể hoàn tất thao tác</strong><div>{error}</div>{selected && <button type="button" className="cm-btn cm-btn-sm" disabled={detailsLoading} onClick={() => void loadClassroomDetail(selected)}>Thử tải lại chi tiết lớp</button>}</div></div>}
    {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}

    {!selected ? <>
      <div className="teacher-filter-row"><label className="teacher-search cm-search-field"><Search size={16} /><input aria-label="Tìm lớp học" placeholder="Tìm theo tên lớp, mã hoặc môn học…" value={query} onChange={event => setQuery(event.target.value)} /></label><select className="cm-select" aria-label="Lọc trạng thái lớp" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="all">Tất cả trạng thái</option><option value="active">Đang hoạt động</option><option value="archived">Đã lưu trữ</option></select><span className="teacher-result-count">{loading ? 'Đang tải…' : `${filteredClassrooms.length} / ${classrooms.length} lớp`}</span></div>
      <div className="cm-table-wrap"><table className="cm-table teacher-class-table"><thead><tr><th>Lớp học</th><th>Môn / khối</th><th>Phòng</th><th>Học sinh</th><th>Bài tập</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>
        {loading ? <tr><td colSpan={7}>Đang tải danh sách lớp…</td></tr> : filteredClassrooms.length === 0 ? <tr><td colSpan={7}>{classrooms.length ? 'Không có lớp khớp bộ lọc.' : 'Chưa có lớp học nào được phân công.'}</td></tr> : filteredClassrooms.map(cls => <tr key={cls.id}><td><strong>{cls.name}</strong><small className="teacher-muted">{cls.code || cls.id}</small></td><td>{[cls.subject, cls.grade].filter(Boolean).join(' · ') || '—'}</td><td>{cls.room || '—'}</td><td>{cls.studentCount}</td><td>{cls.assignmentCount}</td><td><span className={`cm-badge ${teacherStatusClass(cls.status)}`}>{teacherStatusLabel(cls.status)}</span></td><td><div className="cm-actions"><button type="button" className="cm-btn cm-btn-sm" onClick={() => void openClassroom(cls)}>Mở lớp</button><button type="button" className="cm-btn cm-btn-sm cm-btn-danger" disabled={pending} aria-label={`Xóa lớp học ${cls.name}`} onClick={() => requestDeleteClassroom(cls)}><Trash2 size={14} /> Xóa lớp học</button></div></td></tr>)}
      </tbody></table></div>
    </> : <>
      <div className="teacher-detail-grid teacher-class-summary"><div className="teacher-detail-stat"><span>Mã lớp</span><strong>{selected.code || '—'}</strong></div><div className="teacher-detail-stat"><span>Sĩ số hiện tại</span><strong>{detailsLoading ? '—' : students.length}</strong></div><div className="teacher-detail-stat"><span>Bài tập</span><strong>{detailsLoading ? '—' : assignments.length}</strong></div><div className="teacher-detail-stat"><span>Môn học</span><strong>{selected.subject || '—'}</strong></div><div className="teacher-detail-stat"><span>Năm học</span><strong>{selected.academicYear || '—'}</strong></div><div className="teacher-detail-stat"><span>Trạng thái</span><strong><span className={`cm-badge ${teacherStatusClass(selected.status)}`}>{teacherStatusLabel(selected.status)}</span></strong></div></div>
      <div className="cm-tabs teacher-class-tabs" role="tablist" aria-label="Thông tin lớp">
        {([{ id: 'overview', label: 'Tổng quan', icon: School }, { id: 'students', label: `Học sinh (${students.length})`, icon: Users }, { id: 'assignments', label: `Bài tập (${assignments.length})`, icon: BookOpen }, { id: 'announcements', label: `Thông báo (${announcements.length})`, icon: Bell }] as const).map(item => { const Icon = item.icon; return <button type="button" key={item.id} role="tab" aria-selected={tab === item.id} className={`cm-tab ${tab === item.id ? 'active' : ''}`} onClick={() => setTab(item.id)}><Icon size={14} />{item.label}</button> })}
      </div>
      {detailsLoading ? <div className="cm-card content-inline-state" role="status">Đang tải dữ liệu lớp…</div> : <>
        {tab === 'overview' && <section className="cm-card"><div className="cm-card-title">Thông tin lớp</div><dl className="teacher-class-description"><div><dt>Tên lớp</dt><dd>{selected.name}</dd></div><div><dt>Mô tả</dt><dd>{selected.description || 'Chưa có mô tả.'}</dd></div><div><dt>Khối</dt><dd>{selected.grade || '—'}</dd></div><div><dt>Phòng học</dt><dd>{selected.room || '—'}</dd></div></dl><h3 className="teacher-section-title">Hoạt động gần đây</h3>{activities.length === 0 ? <p className="content-inline-state">Chưa có hoạt động được ghi nhận.</p> : <div className="teacher-activity-list">{activities.slice(0, 8).map(activity => <div key={activity.id}><strong>{activity.action}</strong><p>{activity.detail}</p><small>{activity.actor} · {displayDate(activity.timestamp)}</small></div>)}</div>}</section>}
        {tab === 'students' && <section className="teacher-section">
          <div className="cm-card teacher-section">
            <div className="cm-card-title">Ghi danh học sinh vào lớp</div>
            <div className="teacher-filter-row" style={{ marginBottom: 0 }}>
              <input
                type="email"
                className="cm-input"
                aria-label="Email học sinh cần ghi danh"
                placeholder="Nhập email học sinh (tài khoản learner)…"
                value={enrollEmail}
                onChange={event => setEnrollEmail(event.target.value)}
                onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void enrollStudent() } }}
                disabled={pending}
              />
              <button type="button" className="cm-btn cm-btn-primary" disabled={pending || !enrollEmail.trim()} onClick={() => void enrollStudent()}>
                <UserPlus size={15} /> {pending ? 'Đang xử lý…' : 'Thêm vào lớp'}
              </button>
            </div>
            <p className="teacher-inline-note">Chỉ ghi danh tài khoản học viên hợp lệ. Khi gỡ khỏi lớp, lịch sử học tập vẫn được giữ nguyên.</p>
          </div>
          <div className="teacher-filter-row"><label className="teacher-search cm-search-field"><Search size={16} /><input aria-label="Tìm học sinh" placeholder="Tìm theo tên, email hoặc mã học sinh…" value={studentQuery} onChange={event => setStudentQuery(event.target.value)} /></label><span className="teacher-result-count">{filteredStudents.length} học sinh</span></div>
          <div className="cm-table-wrap"><table className="cm-table"><thead><tr><th>Học sinh</th><th>Email</th><th>Khối</th><th>Ngày tham gia</th><th>Thao tác</th></tr></thead><tbody>{filteredStudents.length === 0 ? <tr><td colSpan={5}>Chưa có học sinh trong danh sách này.</td></tr> : filteredStudents.map(student => {
            const otherActiveClasses = classrooms.filter(c => c.id !== selected.id && c.status === 'active')
            return <tr key={student.id}>
              <td><button type="button" className="teacher-table-link" onClick={() => void openStudentDetail(student.studentId)}>{student.studentName}</button></td>
              <td>{student.studentEmail || '—'}</td>
              <td>{student.studentGrade || '—'}</td>
              <td>{displayDate(student.enrolledAt)}</td>
              <td><div className="cm-actions">
                <button type="button" className="cm-btn cm-btn-sm" onClick={() => void openStudentDetail(student.studentId)}>Xem tiến độ</button>
                {otherActiveClasses.length > 0 && <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => openTransferStudent(student)}><ArrowRightLeft size={14} /> Chuyển lớp</button>}
                {confirmRemoveStudentId === student.studentId
                  ? <><button type="button" className="cm-btn cm-btn-sm cm-btn-danger" disabled={pending} onClick={() => void removeStudent(student.studentId)}>Xác nhận gỡ</button><button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => setConfirmRemoveStudentId(null)}>Huỷ</button></>
                  : <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => setConfirmRemoveStudentId(student.studentId)}><Trash2 size={14} /> Gỡ</button>}
              </div></td>
            </tr>
          })}</tbody></table></div>
        </section>}
        {tab === 'assignments' && <div className="cm-table-wrap"><table className="cm-table"><thead><tr><th>Bài tập</th><th>Hạn nộp</th><th>Bài nộp</th><th>Trạng thái</th></tr></thead><tbody>{assignments.length === 0 ? <tr><td colSpan={4}>Chưa có bài tập trong lớp này.</td></tr> : assignments.map(assignment => <tr key={assignment.id}><td><strong>{assignment.title}</strong></td><td>{displayDate(assignment.dueDate)}</td><td>{assignment.submissionsCount} / {assignment.totalStudents}</td><td><span className={`cm-badge ${teacherStatusClass(assignment.status)}`}>{teacherStatusLabel(assignment.status)}</span></td></tr>)}</tbody></table></div>}
        {tab === 'announcements' && <div className="cm-grid-2 teacher-announcement-layout"><section className="cm-card"><h2 className="cm-card-title">Đăng thông báo</h2><div className="cm-form-group"><label htmlFor="teacher-announcement-title">Tiêu đề <span aria-hidden="true">*</span></label><input id="teacher-announcement-title" className="cm-input" maxLength={200} value={annTitle} onChange={event => setAnnTitle(event.target.value)} /></div><div className="cm-form-group"><label htmlFor="teacher-announcement-body">Nội dung <span aria-hidden="true">*</span></label><textarea id="teacher-announcement-body" className="cm-textarea" rows={5} maxLength={2000} value={annBody} onChange={event => setAnnBody(event.target.value)} /></div><button type="button" className="cm-btn cm-btn-primary" disabled={pending || !annTitle.trim() || !annBody.trim()} onClick={() => void postAnnouncement()}>Đăng thông báo</button></section><section className="cm-card"><h2 className="cm-card-title">Thông báo đã đăng</h2>{announcements.length === 0 ? <p className="content-inline-state">Chưa có thông báo nào cho lớp này.</p> : <div className="teacher-activity-list">{announcements.map(announcement => <article key={announcement.id}><strong>{announcement.title}</strong>{announcement.isPinned && <span className="cm-badge">Đã ghim</span>}<p>{announcement.body}</p><small>{displayDate(announcement.createdAt)}</small></article>)}</div>}</section></div>}
      </>}
    </>}

    {editOpen && <div className="cm-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setEditOpen(false) }}><section className="cm-modal teacher-class-modal" role="dialog" aria-modal="true" aria-labelledby="teacher-class-form-title"><div className="cm-modal-header"><h2 id="teacher-class-form-title">{editingId ? 'Chỉnh sửa lớp học' : 'Tạo lớp học'}</h2><button type="button" className="cm-btn cm-btn-sm" aria-label="Đóng" onClick={() => setEditOpen(false)}><X size={16} /></button></div><div className="teacher-modal-body"><div className="cm-grid-2"><div className="cm-form-group"><label htmlFor="class-name">Tên lớp <span aria-hidden="true">*</span></label><input id="class-name" className="cm-input" maxLength={160} value={classForm.name} onChange={event => setClassForm(current => ({ ...current, name: event.target.value }))} /></div><div className="cm-form-group"><label htmlFor="class-code">Mã lớp</label><input id="class-code" className="cm-input" maxLength={64} value={classForm.code} onChange={event => setClassForm(current => ({ ...current, code: event.target.value }))} /></div><div className="cm-form-group"><label htmlFor="class-subject">Môn học</label><input id="class-subject" className="cm-input" maxLength={100} value={classForm.subject} onChange={event => setClassForm(current => ({ ...current, subject: event.target.value }))} /></div><div className="cm-form-group"><label htmlFor="class-grade">Khối</label><input id="class-grade" className="cm-input" maxLength={32} value={classForm.grade} onChange={event => setClassForm(current => ({ ...current, grade: event.target.value }))} /></div><div className="cm-form-group"><label htmlFor="class-room">Phòng học</label><input id="class-room" className="cm-input" maxLength={80} value={classForm.room} onChange={event => setClassForm(current => ({ ...current, room: event.target.value }))} /></div><div className="cm-form-group"><label htmlFor="class-year">Năm học</label><input id="class-year" className="cm-input" maxLength={32} value={classForm.academicYear} onChange={event => setClassForm(current => ({ ...current, academicYear: event.target.value }))} /></div><div className="cm-form-group teacher-class-description-field"><label htmlFor="class-description">Mô tả</label><textarea id="class-description" className="cm-textarea" rows={3} maxLength={1000} value={classForm.description} onChange={event => setClassForm(current => ({ ...current, description: event.target.value }))} /></div></div><p className="teacher-inline-note">Học sinh tham gia lớp theo quy trình ghi danh hiện có.</p></div><footer className="teacher-modal-footer"><button type="button" className="cm-btn" disabled={pending} onClick={() => setEditOpen(false)}>Huỷ</button><button type="button" className="cm-btn cm-btn-primary" disabled={pending || !classForm.name.trim()} onClick={() => void saveClassroom()}>{pending ? 'Đang lưu…' : 'Lưu'}</button></footer></section></div>}

    {(studentDetailLoading || studentDetail) && (
      <div className="cm-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !studentDetailLoading) setStudentDetail(null) }}>
        <section className="cm-modal teacher-student-modal" role="dialog" aria-modal="true" aria-labelledby="student-academic-title">
          <div className="cm-modal-header">
            <h2 id="student-academic-title">{studentDetailLoading ? 'Đang tải tiến độ học tập…' : studentDetail?.student.name}</h2>
            <button type="button" className="cm-btn cm-btn-sm" aria-label="Đóng" disabled={studentDetailLoading} onClick={() => setStudentDetail(null)}><X size={16} /></button>
          </div>
          {studentDetailLoading ? <p className="content-inline-state">Đang tải dữ liệu được phép xem…</p> : studentDetail ? <>
            <p className="teacher-muted">{studentDetail.student.email}</p>
            <div className="teacher-detail-grid">
              <div className="teacher-detail-stat"><span>Tiến độ chung</span><strong>{studentDetail.overallProgress}%</strong></div>
              <div className="teacher-detail-stat"><span>Điểm đánh giá trung bình</span><strong>{studentDetail.averageAssessmentScore}</strong></div>
              <div className="teacher-detail-stat"><span>Hoạt động gần nhất</span><strong>{displayDate(studentDetail.student.lastActive)}</strong></div>
            </div>
            <h3 className="teacher-section-title">Bài học gần đây</h3>
            {studentDetail.recentLessons.length ? studentDetail.recentLessons.map(lesson => <p className="teacher-detail-row" key={lesson.id}>{lesson.title}<span>{lesson.progress}%</span></p>) : <p className="content-inline-state">Chưa có dữ liệu bài học gần đây.</p>}
            <h3 className="teacher-section-title">Bài đánh giá</h3>
            {studentDetail.assessmentAttempts.length ? <div className="cm-table-wrap"><table className="cm-table"><thead><tr><th>Bài đánh giá</th><th>Điểm</th><th>Kết quả</th><th>Ngày</th></tr></thead><tbody>{studentDetail.assessmentAttempts.map(attempt => <tr key={attempt.id}><td>{attempt.title}</td><td>{attempt.score}</td><td>{attempt.passed ? 'Đạt' : 'Chưa đạt'}</td><td>{displayDate(attempt.date)}</td></tr>)}</tbody></table></div> : <p className="content-inline-state">Chưa có lượt đánh giá.</p>}
            {studentDetail.weakAreas.length > 0 && <><h3 className="teacher-section-title">Chủ đề cần ôn tập</h3><ul>{studentDetail.weakAreas.map(area => <li key={area}>{area}</li>)}</ul></>}
          </> : null}
        </section>
      </div>
    )}

    {transferTarget && selected && (
      <div className="cm-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !pending) setTransferTarget(null) }}>
        <section className="cm-modal teacher-class-modal" role="dialog" aria-modal="true" aria-labelledby="transfer-student-title">
          <div className="cm-modal-header">
            <h2 id="transfer-student-title">Chuyển lớp học sinh</h2>
            <button type="button" className="cm-btn cm-btn-sm" aria-label="Đóng" disabled={pending} onClick={() => setTransferTarget(null)}><X size={16} /></button>
          </div>
          <div className="teacher-modal-body">
            <p className="teacher-muted">Học sinh: <strong>{transferTarget.studentName}</strong></p>
            <div className="cm-form-group" style={{ marginTop: 12 }}>
              <label htmlFor="transfer-target-class">Chọn lớp đích <span aria-hidden="true">*</span></label>
              <select id="transfer-target-class" className="cm-select" value={transferTargetClassId} onChange={event => setTransferTargetClassId(event.target.value)} disabled={pending}>
                {classrooms.filter(c => c.id !== selected.id && c.status === 'active').map(cls => (
                  <option key={cls.id} value={cls.id}>{cls.name}{cls.code ? ` (${cls.code})` : ''}</option>
                ))}
              </select>
            </div>
            <p className="teacher-inline-note">Học sinh sẽ được chuyển từ lớp hiện tại sang lớp đích mà không làm mất lịch sử học tập.</p>
          </div>
          <footer className="teacher-modal-footer">
            <button type="button" className="cm-btn" disabled={pending} onClick={() => setTransferTarget(null)}>Huỷ</button>
            <button type="button" className="cm-btn cm-btn-primary" disabled={pending || !transferTargetClassId} onClick={() => void submitTransferStudent()}>
              {pending ? 'Đang chuyển…' : 'Xác nhận chuyển lớp'}
            </button>
          </footer>
        </section>
      </div>
    )}

    {deleteTarget && (
      <div className="cm-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !pending) setDeleteTarget(null) }}>
        <section className="cm-modal teacher-class-delete-modal" role="dialog" aria-modal="true" aria-labelledby="delete-classroom-title">
          <div className="cm-modal-header">
            <h2 id="delete-classroom-title">Xác nhận xóa lớp học</h2>
            <button type="button" className="cm-btn cm-btn-sm" aria-label="Đóng" disabled={pending} onClick={() => setDeleteTarget(null)}><X size={16} /></button>
          </div>
          <div className="teacher-modal-body">
            <p>Bạn có chắc chắn muốn xóa lớp học này không? Toàn bộ bài tập, bài kiểm tra và dữ liệu liên quan thuộc lớp sẽ bị xóa. Hành động này không thể hoàn tác.</p>
            <p className="teacher-muted">Lớp học: <strong>{deleteTarget.name}</strong></p>
          </div>
          <footer className="teacher-modal-footer">
            <button type="button" className="cm-btn" disabled={pending} onClick={() => setDeleteTarget(null)}>Hủy bỏ</button>
            <button type="button" className="cm-btn cm-btn-danger" disabled={pending} onClick={() => void confirmDeleteClassroom()}>
              {pending ? 'Đang xóa…' : 'Xác nhận xóa'}
            </button>
          </footer>
        </section>
      </div>
    )}
  </div>
}
