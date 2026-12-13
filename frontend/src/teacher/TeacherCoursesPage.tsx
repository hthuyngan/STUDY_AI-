import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle, BarChart3, Bell, Check, ClipboardCheck, Edit3, Eye,
  FolderOpen, Plus, RefreshCw, Search, Send, Users, Wallet,
} from 'lucide-react'
import { contentRequest } from '../content/contentApi'
import { teacherStatusClass, teacherStatusLabel } from './teacherStatus'
import {
  CourseOverflowMenu,
  formatCourseDate,
  formatCoursePrice,
  formatSchedule,
  TeacherCourseFormModal,
  type OverflowMenuItem,
  type TeacherCourse,
} from './teacherCourseShared'

export default function TeacherCoursesPage({
  onOpenCourseDetail,
  onOpenAnalytics,
  onOpenMaterials,
  onOpenAssessments,
}: {
  onOpenCourseDetail?: (courseId: string, tab?: string) => void
  onOpenAnalytics?: (courseId: string) => void
  onOpenMaterials?: (courseId: string) => void
  onOpenAssessments?: (courseId: string) => void
} = {}) {
  const [items, setItems] = useState<TeacherCourse[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<TeacherCourse | null>(null)
  const [confirmSubmitCourse, setConfirmSubmitCourse] = useState<TeacherCourse | null>(null)

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const result = await contentRequest<{ items: TeacherCourse[] }>('/api/v1/teacher/courses', { signal })
      setItems(Array.isArray(result?.items) ? result.items : [])
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được danh sách khóa học.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const openCreate = () => {
    setEditing(null)
    setError(null)
    setModalOpen(true)
  }

  const openEdit = (course: TeacherCourse) => {
    setEditing(course)
    setError(null)
    setModalOpen(true)
  }

  const openDetail = (courseId: string, tab?: string) => {
    if (onOpenCourseDetail) {
      onOpenCourseDetail(courseId, tab)
      return
    }
    if (tab === 'materials' && onOpenMaterials) onOpenMaterials(courseId)
    else if (tab === 'assessments' && onOpenAssessments) onOpenAssessments(courseId)
    else if (tab === 'analytics' && onOpenAnalytics) onOpenAnalytics(courseId)
  }

  const submitForReview = async (course: TeacherCourse) => {
    if (busy) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/teacher/courses/${encodeURIComponent(course.id)}/submit`, {
        method: 'POST',
      })
      setConfirmSubmitCourse(null)
      setNotice(`Đã gửi khóa học “${course.title}” để Content Manager kiểm duyệt.`)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gửi duyệt khóa học.')
    } finally {
      setBusy(false)
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return items.filter(c =>
      (statusFilter === 'all' || c.status === statusFilter) &&
      (!q || `${c.title} ${c.description} ${c.subject} ${c.grade}`.toLowerCase().includes(q))
    )
  }, [items, query, statusFilter])

  const buildOverflowItems = (course: TeacherCourse): OverflowMenuItem[] => {
    const canEdit = course.status === 'draft' || course.status === 'rejected'
    if (canEdit) {
      return [
        {
          id: 'submit',
          label: 'Gửi duyệt khóa học',
          icon: <Send size={14} aria-hidden="true" />,
          onSelect: () => setConfirmSubmitCourse(course),
        },
      ]
    }
    if (course.status === 'approved') {
      return [
        {
          id: 'materials',
          label: 'Học liệu',
          icon: <FolderOpen size={14} aria-hidden="true" />,
          onSelect: () => openDetail(course.id, 'materials'),
        },
        {
          id: 'assessments',
          label: 'Bài tập và kiểm tra',
          icon: <ClipboardCheck size={14} aria-hidden="true" />,
          onSelect: () => openDetail(course.id, 'assessments'),
        },
        {
          id: 'enrollments',
          label: 'Học viên và học phí',
          icon: <Users size={14} aria-hidden="true" />,
          onSelect: () => openDetail(course.id, 'enrollments'),
        },
        {
          id: 'announcements',
          label: 'Thông báo',
          icon: <Bell size={14} aria-hidden="true" />,
          onSelect: () => openDetail(course.id, 'announcements'),
        },
        {
          id: 'analytics',
          label: 'Phân tích',
          icon: <BarChart3 size={14} aria-hidden="true" />,
          onSelect: () => openDetail(course.id, 'analytics'),
        },
        {
          id: 'finance',
          label: 'Hoàn thành / hủy khóa',
          icon: <Wallet size={14} aria-hidden="true" />,
          onSelect: () => openDetail(course.id, 'finance'),
        },
      ]
    }
    if (course.status === 'completed' || course.status === 'cancelled') {
      return [
        {
          id: 'enrollments',
          label: 'Học viên và học phí',
          icon: <Users size={14} aria-hidden="true" />,
          onSelect: () => openDetail(course.id, 'enrollments'),
        },
        {
          id: 'analytics',
          label: 'Phân tích',
          icon: <BarChart3 size={14} aria-hidden="true" />,
          onSelect: () => openDetail(course.id, 'analytics'),
        },
      ]
    }
    return []
  }

  return (
    <div className="teacher-page teacher-courses">
      <header className="cm-header">
        <div>
          <h1>Khóa học của tôi</h1>
          <p>Quản lý danh sách khóa học Toán 12. Mở trang chi tiết để quản lý học liệu, bài tập, học viên và thông báo.</p>
        </div>
        <div className="cm-actions">
          <button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới
          </button>
          <button type="button" className="cm-btn cm-btn-primary" onClick={openCreate}>
            <Plus size={16} /> Tạo khóa học
          </button>
        </div>
      </header>

      {error && !modalOpen && (
        <div className="cm-alert cm-alert-error" role="alert">
          <AlertTriangle size={18} />
          <div>
            <strong>Không thể hoàn tất thao tác</strong>
            <div>{error}</div>
          </div>
        </div>
      )}
      {notice && (
        <div className="cm-alert cm-alert-success" role="status">
          <Check size={18} />
          <div>{notice}</div>
        </div>
      )}

      {confirmSubmitCourse && (
        <div className="cm-alert cm-alert-warn teacher-submit-confirm-banner" role="region" aria-label="Xác nhận gửi duyệt khóa học">
          <Send size={18} />
          <div style={{ flex: 1 }}>
            <strong>Gửi duyệt khóa học “{confirmSubmitCourse.title}”?</strong>
            <div>Sau khi gửi duyệt, khóa học sẽ chuyển sang trạng thái chờ Content Manager kiểm duyệt và tạm khóa chỉnh sửa.</div>
          </div>
          <div className="cm-actions">
            <button type="button" className="cm-btn cm-btn-sm" disabled={busy} onClick={() => setConfirmSubmitCourse(null)}>
              Huỷ
            </button>
            <button type="button" className="cm-btn cm-btn-sm cm-btn-primary" disabled={busy} onClick={() => void submitForReview(confirmSubmitCourse)}>
              {busy ? 'Đang gửi…' : 'Xác nhận gửi duyệt'}
            </button>
          </div>
        </div>
      )}

      <div className="teacher-filter-row">
        <label className="teacher-search cm-search-field">
          <Search size={16} />
          <input
            aria-label="Tìm khóa học"
            placeholder="Tìm theo tên khóa học, mô tả…"
            value={query}
            onChange={event => setQuery(event.target.value)}
          />
        </label>
        <select
          className="cm-select"
          aria-label="Lọc trạng thái khóa học"
          value={statusFilter}
          onChange={event => setStatusFilter(event.target.value)}
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="draft">Bản nháp</option>
          <option value="pending">Chờ duyệt</option>
          <option value="approved">Đã xuất bản</option>
          <option value="rejected">Cần chỉnh sửa</option>
          <option value="completed">Đã hoàn thành</option>
          <option value="cancelled">Đã hủy</option>
        </select>
        <span className="teacher-result-count">
          {loading ? 'Đang tải…' : `${filtered.length} / ${items.length} khóa học`}
        </span>
      </div>

      <section className="cm-card">
        <div className="cm-table-wrap">
          <table className="cm-table teacher-courses-table">
            <thead>
              <tr>
                <th>Khóa học</th>
                <th>Lịch giảng dạy</th>
                <th>Học phí</th>
                <th>Trạng thái</th>
                <th>Cập nhật</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} role="status">Đang tải danh sách khóa học…</td></tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    {items.length ? 'Không có khóa học khớp bộ lọc.' : 'Bạn chưa tạo khóa học nào. Nhấn “Tạo khóa học” để bắt đầu.'}
                  </td>
                </tr>
              ) : (
                filtered.map(course => {
                  const canEdit = course.status === 'draft' || course.status === 'rejected'
                  const overflowItems = buildOverflowItems(course)
                  return (
                    <tr key={course.id}>
                      <td>
                        <button
                          type="button"
                          className="teacher-table-link teacher-course-title-link"
                          onClick={() => openDetail(course.id)}
                        >
                          {course.title}
                        </button>
                        {course.rejectionReason ? (
                          <small className="teacher-muted" style={{ color: 'var(--danger, #b42318)' }}>
                            Lý do từ chối: {course.rejectionReason}
                          </small>
                        ) : course.description ? (
                          <small className="teacher-muted teacher-course-desc-clamp">{course.description}</small>
                        ) : null}
                      </td>
                      <td>
                        <strong>{formatCourseDate(course.startDate)} – {formatCourseDate(course.endDate)}</strong>
                        <small className="teacher-muted">{course.maxStudents ? `Tối đa ${course.maxStudents} học viên` : 'Chưa giới hạn sĩ số'}</small>
                        {course.scheduleJson && <small className="teacher-muted" style={{ whiteSpace: 'pre-wrap' }}>{formatSchedule(course.scheduleJson)}</small>}
                      </td>
                      <td>{formatCoursePrice(course.priceVnd)}</td>
                      <td>
                        <span className={`cm-badge ${teacherStatusClass(course.status)}`}>
                          {course.status === 'pending' ? 'Chờ duyệt' : teacherStatusLabel(course.status)}
                        </span>
                      </td>
                      <td>{formatCourseDate(course.updatedAt)}</td>
                      <td>
                        <div className="cm-actions teacher-course-row-actions">
                          <button
                            type="button"
                            className="cm-btn cm-btn-sm cm-btn-primary"
                            disabled={busy}
                            onClick={() => openDetail(course.id)}
                          >
                            <Eye size={14} aria-hidden="true" /> Xem chi tiết
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              className="cm-btn cm-btn-sm"
                              disabled={busy}
                              onClick={() => openEdit(course)}
                            >
                              <Edit3 size={14} aria-hidden="true" /> Chỉnh sửa
                            </button>
                          )}
                          <CourseOverflowMenu
                            label={`Thao tác khác cho ${course.title}`}
                            items={overflowItems}
                            disabled={busy}
                          />
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <TeacherCourseFormModal
        open={modalOpen}
        editing={editing}
        busy={busy}
        onBusyChange={setBusy}
        onClose={() => {
          setModalOpen(false)
          setEditing(null)
        }}
        onSaved={async message => {
          setNotice(message)
          await load()
        }}
      />
    </div>
  )
}
