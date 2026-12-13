import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle, ArrowLeft, BarChart3, Bell, BookOpen, CalendarDays, Check,
  CheckCircle2, ClipboardCheck, Clock, Edit3, FolderOpen, RefreshCw, Send,
  Users, Wallet, XCircle,
} from 'lucide-react'
import { contentRequest } from '../content/contentApi'
import { teacherStatusClass, teacherStatusLabel } from './teacherStatus'
import TeacherMaterialsPage from './TeacherMaterialsPage'
import TeacherAssessmentWorkspace from './TeacherAssessmentWorkspace'
import TeacherCourseAnnouncements from './TeacherCourseAnnouncements'
import TeacherAnalyticsPage from './TeacherAnalyticsPage'
import {
  CourseOverflowMenu,
  enrollmentStatusLabel,
  formatCourseDate,
  formatCoursePrice,
  formatSchedule,
  TeacherCourseFinanceModal,
  TeacherCourseFormModal,
  type CourseEnrollment,
  type FinancialReviewState,
  type OverflowMenuItem,
  type TeacherCourse,
} from './teacherCourseShared'

export type CourseDetailTab =
  | 'overview'
  | 'materials'
  | 'assessments'
  | 'enrollments'
  | 'announcements'
  | 'analytics'
  | 'finance'

const DETAIL_TABS: { id: CourseDetailTab; label: string; icon: typeof BookOpen }[] = [
  { id: 'overview', label: 'Tổng quan', icon: BookOpen },
  { id: 'materials', label: 'Học liệu', icon: FolderOpen },
  { id: 'assessments', label: 'Bài tập & kiểm tra', icon: ClipboardCheck },
  { id: 'enrollments', label: 'Học viên & học phí', icon: Users },
  { id: 'announcements', label: 'Thông báo', icon: Bell },
  { id: 'analytics', label: 'Phân tích', icon: BarChart3 },
  { id: 'finance', label: 'Hoàn tiền / hủy khóa', icon: Wallet },
]

function normalizeTab(value?: string | null): CourseDetailTab {
  if (value && DETAIL_TABS.some(t => t.id === value)) return value as CourseDetailTab
  return 'overview'
}

export default function TeacherCourseDetailPage({
  courseId,
  initialTab,
  onBack,
  onTabChange,
  onOpenSubmissions,
  onOpenGrades,
}: {
  courseId: string
  initialTab?: string
  onBack: () => void
  onTabChange?: (tab: CourseDetailTab) => void
  onOpenSubmissions?: (courseId: string) => void
  onOpenGrades?: (courseId: string) => void
}) {
  const [tab, setTab] = useState<CourseDetailTab>(() => normalizeTab(initialTab ?? new URLSearchParams(location.search).get('tab')))
  const [course, setCourse] = useState<TeacherCourse | null>(null)
  const [enrollments, setEnrollments] = useState<CourseEnrollment[]>([])
  const [loading, setLoading] = useState(true)
  const [enrollmentsLoading, setEnrollmentsLoading] = useState(false)
  const [enrollmentsError, setEnrollmentsError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [confirmSubmit, setConfirmSubmit] = useState(false)
  const [financialReview, setFinancialReview] = useState<FinancialReviewState | null>(null)
  const financialInvokerRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (initialTab) setTab(normalizeTab(initialTab))
  }, [initialTab])

  const selectTab = (nextTab: CourseDetailTab) => {
    setTab(nextTab)
    onTabChange?.(nextTab)
  }

  const loadCourseAndEnrollments = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    setEnrollmentsError(null)
    try {
      const listRes = await contentRequest<{ items: TeacherCourse[] }>('/api/v1/teacher/courses', { signal })
      const found = Array.isArray(listRes?.items) ? listRes.items.find(item => item.id === courseId) ?? null : null
      if (!found) {
        if (!signal?.aborted) setCourse(null)
        return
      }
      if (!signal?.aborted) setCourse(found)

      setEnrollmentsLoading(true)
      try {
        const enrollRes = await contentRequest<{ items: CourseEnrollment[] }>(
          `/api/v1/teacher/courses/${encodeURIComponent(courseId)}/enrollments`,
          { signal },
        )
        if (!signal?.aborted) setEnrollments(Array.isArray(enrollRes?.items) ? enrollRes.items : [])
      } catch (enrollErr) {
        if (enrollErr instanceof DOMException && enrollErr.name === 'AbortError') return
        if (!signal?.aborted) {
          setEnrollmentsError(enrollErr instanceof Error ? enrollErr.message : 'Không tải được danh sách học viên.')
        }
      } finally {
        if (!signal?.aborted) setEnrollmentsLoading(false)
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được thông tin khóa học.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [courseId])

  useEffect(() => {
    const controller = new AbortController()
    void loadCourseAndEnrollments(controller.signal)
    return () => controller.abort()
  }, [loadCourseAndEnrollments])

  const submitForReview = async () => {
    if (!course || busy) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/teacher/courses/${encodeURIComponent(course.id)}/submit`, { method: 'POST' })
      setConfirmSubmit(false)
      setNotice(`Đã gửi khóa học “${course.title}” để Content Manager kiểm duyệt.`)
      await loadCourseAndEnrollments()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gửi duyệt khóa học.')
    } finally {
      setBusy(false)
    }
  }

  const openFinancialReview = async (action: 'complete' | 'cancel') => {
    if (!course || busy) return
    financialInvokerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const result = await contentRequest<{ items: CourseEnrollment[] }>(
        `/api/v1/teacher/courses/${encodeURIComponent(course.id)}/enrollments`,
      )
      const latest = Array.isArray(result?.items) ? result.items : []
      setEnrollments(latest)
      setFinancialReview({ course, action, enrollments: latest, error: '' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được số học phí đang giữ.')
    } finally {
      setBusy(false)
    }
  }

  const confirmFinancialAction = async () => {
    if (!financialReview || busy) return
    const { course: targetCourse, action } = financialReview
    setBusy(true)
    setFinancialReview(current => current ? { ...current, error: '' } : current)
    try {
      await contentRequest(`/api/v1/teacher/courses/${encodeURIComponent(targetCourse.id)}/${action}`, { method: 'POST' })
      setNotice(action === 'complete' ? 'Đã hoàn thành khóa học và quyết toán học phí đang giữ.' : 'Đã hủy khóa học và hoàn học phí chưa quyết toán.')
      await loadCourseAndEnrollments()
      setFinancialReview(null)
    } catch (err) {
      setFinancialReview(current => current ? { ...current, error: err instanceof Error ? err.message : 'Không thể hoàn tất thao tác.' } : current)
    } finally {
      setBusy(false)
    }
  }

  const stats = useMemo(() => {
    const active = enrollments.filter(e => e.status === 'active')
    const settled = enrollments.filter(e => e.status === 'settled')
    const refunded = enrollments.filter(e => e.status === 'refunded')
    return {
      totalCount: enrollments.length,
      activeCount: active.length,
      heldVnd: active.reduce((sum, e) => sum + e.tuitionVnd, 0),
      settledVnd: settled.reduce((sum, e) => sum + e.tuitionVnd, 0),
      refundedVnd: refunded.reduce((sum, e) => sum + e.tuitionVnd, 0),
    }
  }, [enrollments])

  if (loading) {
    return (
      <div className="teacher-page teacher-course-detail">
        <div className="teacher-detail-backbar">
          <button type="button" className="cm-btn cm-btn-sm" onClick={onBack}>
            <ArrowLeft size={16} aria-hidden="true" /> Quay lại danh sách
          </button>
        </div>
        <section className="cm-card content-inline-state" role="status">
          <RefreshCw size={18} className="spin" aria-hidden="true" /> Đang tải chi tiết khóa học…
        </section>
      </div>
    )
  }

  if (!course) {
    return (
      <div className="teacher-page teacher-course-detail">
        <div className="teacher-detail-backbar">
          <button type="button" className="cm-btn cm-btn-sm" onClick={onBack}>
            <ArrowLeft size={16} aria-hidden="true" /> Quay lại danh sách
          </button>
        </div>
        <section className="cm-card" role="alert">
          <div className="cm-alert cm-alert-error">
            <AlertTriangle size={18} />
            <div>
              <strong>{error ? 'Không tải được khóa học' : 'Không tìm thấy khóa học'}</strong>
              <div>{error ?? 'Khóa học không tồn tại hoặc bạn không có quyền truy cập.'}</div>
            </div>
          </div>
          <div className="cm-actions" style={{ marginTop: 12 }}>
            <button type="button" className="cm-btn" onClick={() => void loadCourseAndEnrollments()}>
              <RefreshCw size={16} /> Thử lại
            </button>
            <button type="button" className="cm-btn cm-btn-primary" onClick={onBack}>
              Quay lại danh sách
            </button>
          </div>
        </section>
      </div>
    )
  }

  const canEdit = course.status === 'draft' || course.status === 'rejected'
  const isApproved = course.status === 'approved'
  const scheduleFormatted = formatSchedule(course.scheduleJson)

  const headerOverflowItems: OverflowMenuItem[] = isApproved
    ? [
        {
          id: 'announcements',
          label: 'Đăng thông báo cho học viên',
          icon: <Bell size={14} aria-hidden="true" />,
          onSelect: () => selectTab('announcements'),
        },
        {
          id: 'cancel',
          label: 'Hủy khóa và hoàn tiền',
          icon: <XCircle size={14} aria-hidden="true" />,
          danger: true,
          onSelect: () => void openFinancialReview('cancel'),
        },
      ]
    : []

  return (
    <div className="teacher-page teacher-course-detail">
      <div className="teacher-detail-backbar">
        <button type="button" className="cm-btn cm-btn-sm" onClick={onBack}>
          <ArrowLeft size={16} aria-hidden="true" /> Quay lại danh sách
        </button>
        <button type="button" className="cm-btn cm-btn-sm" onClick={() => void loadCourseAndEnrollments()} disabled={busy}>
          <RefreshCw size={15} className={busy ? 'spin' : ''} aria-hidden="true" /> Làm mới
        </button>
      </div>

      <section className="cm-card teacher-course-hero">
        <div className="teacher-course-hero-top">
          <div className="teacher-course-hero-info">
            <div className="teacher-course-hero-badges">
              <span className={`cm-badge ${teacherStatusClass(course.status)}`}>
                {course.status === 'pending' ? 'Chờ duyệt' : teacherStatusLabel(course.status)}
              </span>
              <span className="teacher-muted">{course.subject} · Lớp {course.grade}</span>
            </div>
            <h1>{course.title}</h1>
            <p className="teacher-course-hero-desc">
              {course.description?.trim() ? course.description : 'Chưa có mô tả ngắn cho khóa học này.'}
            </p>
          </div>

          <div className="cm-actions teacher-course-hero-actions">
            {canEdit && (
              <>
                <button type="button" className="cm-btn" disabled={busy} onClick={() => setEditOpen(true)}>
                  <Edit3 size={16} aria-hidden="true" /> Chỉnh sửa khóa học
                </button>
                <button type="button" className="cm-btn cm-btn-primary" disabled={busy} onClick={() => setConfirmSubmit(true)}>
                  <Send size={16} aria-hidden="true" /> Gửi duyệt
                </button>
              </>
            )}
            {isApproved && (
              <>
                <button type="button" className="cm-btn cm-btn-primary" disabled={busy} onClick={() => void openFinancialReview('complete')}>
                  <CheckCircle2 size={16} aria-hidden="true" /> Hoàn thành khóa học
                </button>
                <CourseOverflowMenu label="Thao tác khác" items={headerOverflowItems} disabled={busy} />
              </>
            )}
          </div>
        </div>

        {course.rejectionReason && (
          <div className="cm-alert cm-alert-error" role="alert" style={{ marginTop: 14 }}>
            <AlertTriangle size={18} />
            <div>
              <strong>Lý do cần chỉnh sửa</strong>
              <div>{course.rejectionReason}</div>
            </div>
          </div>
        )}

        <dl className="teacher-course-hero-meta">
          <div>
            <dt><Wallet size={14} aria-hidden="true" /> Học phí</dt>
            <dd>{formatCoursePrice(course.priceVnd)}</dd>
          </div>
          <div>
            <dt><CalendarDays size={14} aria-hidden="true" /> Lịch giảng dạy</dt>
            <dd>
              <span>{formatCourseDate(course.startDate)} – {formatCourseDate(course.endDate)}</span>
              {scheduleFormatted && <small className="teacher-muted" style={{ display: 'block', whiteSpace: 'pre-wrap' }}>{scheduleFormatted}</small>}
            </dd>
          </div>
          <div>
            <dt><Users size={14} aria-hidden="true" /> Học viên</dt>
            <dd>
              {enrollmentsLoading
                ? 'Đang tải…'
                : course.maxStudents
                  ? `${stats.totalCount} / ${course.maxStudents} học viên`
                  : `${stats.totalCount} học viên`}
            </dd>
          </div>
          <div>
            <dt><Clock size={14} aria-hidden="true" /> Cập nhật lần cuối</dt>
            <dd>{formatCourseDate(course.updatedAt)}</dd>
          </div>
        </dl>
      </section>

      {error && (
        <div className="cm-alert cm-alert-error" role="alert">
          <AlertTriangle size={18} />
          <div><strong>Không thể hoàn tất thao tác</strong><div>{error}</div></div>
        </div>
      )}
      {notice && (
        <div className="cm-alert cm-alert-success" role="status">
          <Check size={18} />
          <div>{notice}</div>
        </div>
      )}

      {confirmSubmit && canEdit && (
        <div className="cm-alert cm-alert-warn teacher-submit-confirm-banner" role="region" aria-label="Xác nhận gửi duyệt khóa học">
          <Send size={18} />
          <div style={{ flex: 1 }}>
            <strong>Xác nhận gửi duyệt khóa học?</strong>
            <div>Khóa học sẽ được chuyển tới Content Manager để kiểm duyệt trước khi mở đăng ký cho học viên.</div>
          </div>
          <div className="cm-actions">
            <button type="button" className="cm-btn cm-btn-sm" disabled={busy} onClick={() => setConfirmSubmit(false)}>Huỷ</button>
            <button type="button" className="cm-btn cm-btn-sm cm-btn-primary" disabled={busy} onClick={() => void submitForReview()}>
              {busy ? 'Đang gửi…' : 'Xác nhận gửi duyệt'}
            </button>
          </div>
        </div>
      )}

      <div className="cm-tabs teacher-course-detail-tabs" role="tablist" aria-label="Quản lý chi tiết khóa học">
        {DETAIL_TABS.map(item => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`cm-tab ${active ? 'active' : ''}`}
              onClick={() => selectTab(item.id)}
            >
              <Icon size={16} aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          )
        })}
      </div>

      <div className="teacher-course-detail-panel" role="tabpanel" aria-label={DETAIL_TABS.find(t => t.id === tab)?.label}>
        {tab === 'overview' && (
          <section className="cm-card teacher-course-overview">
            <h2 className="cm-card-title">Thông tin tổng quan</h2>
            <dl className="teacher-class-description">
              <div>
                <dt>Mục tiêu học tập</dt>
                <dd>{course.learningObjectives?.trim() || 'Chưa cập nhật mục tiêu học tập.'}</dd>
              </div>
              <div>
                <dt>Sĩ số tối đa</dt>
                <dd>{course.maxStudents ? `${course.maxStudents} học viên` : 'Không giới hạn'}</dd>
              </div>
              <div className="teacher-class-description-field">
                <dt>Mô tả chi tiết</dt>
                <dd style={{ whiteSpace: 'pre-wrap' }}>{course.description?.trim() || 'Chưa có mô tả chi tiết.'}</dd>
              </div>
              <div>
                <dt>Lịch giảng dạy hằng tuần</dt>
                <dd style={{ whiteSpace: 'pre-wrap' }}>{scheduleFormatted || 'Chưa thiết lập lịch hằng tuần.'}</dd>
              </div>
              <div>
                <dt>Mốc thời gian</dt>
                <dd>
                  <div>Bắt đầu: {formatCourseDate(course.startDate)}</div>
                  <div>Kết thúc: {formatCourseDate(course.endDate)}</div>
                  {course.submittedAt && <div>Gửi duyệt: {formatCourseDate(course.submittedAt)}</div>}
                  {course.publishedAt && <div>Xuất bản: {formatCourseDate(course.publishedAt)}</div>}
                </dd>
              </div>
            </dl>
          </section>
        )}

        {tab === 'materials' && <TeacherMaterialsPage initialCourseId={course.id} />}

        {tab === 'assessments' && <TeacherAssessmentWorkspace initialCourseId={course.id} />}

        {tab === 'enrollments' && (
          <section className="cm-card">
            <header className="cm-header">
              <div>
                <h2>Học viên và học phí</h2>
                <p>Theo dõi danh sách học viên đăng ký và trạng thái giữ/quyết toán học phí.</p>
              </div>
            </header>
            <div className="metrics content-metrics" style={{ marginBottom: 18 }}>
              <article className="metric">
                <span className="metric-label">Học viên đang học</span>
                <strong className="metric-value">{stats.activeCount}</strong>
              </article>
              <article className="metric">
                <span className="metric-label">Học phí đang giữ</span>
                <strong className="metric-value">{formatCoursePrice(stats.heldVnd)}</strong>
              </article>
              <article className="metric">
                <span className="metric-label">Đã quyết toán</span>
                <strong className="metric-value">{formatCoursePrice(stats.settledVnd)}</strong>
              </article>
            </div>
            {enrollmentsError && (
              <div className="cm-alert cm-alert-error" role="alert">
                <AlertTriangle size={18} />
                <div>{enrollmentsError}</div>
              </div>
            )}
            {enrollmentsLoading ? (
              <p role="status">Đang tải danh sách học viên…</p>
            ) : enrollments.length === 0 ? (
              <p className="teacher-muted">Chưa có học viên nào đăng ký khóa học này.</p>
            ) : (
              <div className="cm-table-wrap">
                <table className="cm-table">
                  <thead>
                    <tr>
                      <th>Học viên</th>
                      <th>Học phí</th>
                      <th>Trạng thái</th>
                      <th>Ngày đăng ký</th>
                    </tr>
                  </thead>
                  <tbody>
                    {enrollments.map(item => (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.studentName}</strong>
                          {item.studentGrade && <small className="cm-muted" style={{ display: 'block' }}>{item.studentGrade}</small>}
                        </td>
                        <td>{formatCoursePrice(item.tuitionVnd)}</td>
                        <td>{enrollmentStatusLabel(item.status)}</td>
                        <td>{formatCourseDate(item.enrolledAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {tab === 'announcements' && (
          <TeacherCourseAnnouncements courseId={course.id} courseTitle={course.title} />
        )}

        {tab === 'analytics' && (
          <TeacherAnalyticsPage
            initialCourseId={course.id}
            onOpenSubmissions={onOpenSubmissions}
            onOpenGrades={onOpenGrades}
          />
        )}

        {tab === 'finance' && (
          <section className="cm-card">
            <header className="cm-header">
              <div>
                <h2>Hoàn thành hoặc hủy khóa học</h2>
                <p>Học phí của học viên được giữ an toàn cho đến khi bạn hoàn thành khóa học (quyết toán) hoặc hủy khóa (hoàn tiền).</p>
              </div>
            </header>
            <dl className="teacher-finance-confirm-summary">
              <div>
                <dt>Học viên đang giữ học phí</dt>
                <dd>{stats.activeCount}</dd>
              </div>
              <div>
                <dt>Tổng học phí đang giữ</dt>
                <dd>{formatCoursePrice(stats.heldVnd)}</dd>
              </div>
            </dl>
            {!isApproved ? (
              <p className="teacher-muted">
                Thao tác hoàn thành hoặc hủy khóa chỉ áp dụng khi khóa học đang ở trạng thái <strong>Đã xuất bản</strong>.
              </p>
            ) : null}
            <div className="cm-actions" style={{ marginTop: 14 }}>
              <button
                type="button"
                className="cm-btn cm-btn-primary"
                disabled={busy || !isApproved}
                onClick={() => void openFinancialReview('complete')}
              >
                <CheckCircle2 size={16} aria-hidden="true" /> Hoàn thành khóa học &amp; quyết toán
              </button>
              <button
                type="button"
                className="cm-btn cm-btn-danger"
                disabled={busy || !isApproved}
                onClick={() => void openFinancialReview('cancel')}
              >
                <XCircle size={16} aria-hidden="true" /> Hủy khóa &amp; hoàn tiền
              </button>
            </div>
          </section>
        )}
      </div>

      <TeacherCourseFormModal
        open={editOpen}
        editing={course}
        busy={busy}
        onBusyChange={setBusy}
        onClose={() => setEditOpen(false)}
        onSaved={async message => {
          setNotice(message)
          await loadCourseAndEnrollments()
        }}
      />

      <TeacherCourseFinanceModal
        review={financialReview}
        invokerRef={financialInvokerRef}
        busy={busy}
        onClose={() => setFinancialReview(null)}
        onConfirm={confirmFinancialAction}
      />
    </div>
  )
}
