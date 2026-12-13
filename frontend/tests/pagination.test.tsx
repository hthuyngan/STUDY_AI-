import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import * as authModule from '../src/auth'

const contentMocks = vi.hoisted(() => ({
  contentRequest: vi.fn(),
}))

vi.mock('../src/content/contentApi', async importOriginal => {
  const actual = await importOriginal<typeof import('../src/content/contentApi')>()
  return { ...actual, contentRequest: contentMocks.contentRequest }
})

const studentApiMocks = vi.hoisted(() => ({
  getAssignmentsPaged: vi.fn(),
  getAssignments: vi.fn(),
  getBlueprints: vi.fn(),
  getClassrooms: vi.fn(),
  getMyTickets: vi.fn(),
  getMyTicket: vi.fn(),
  getMistakes: vi.fn(),
  joinClassroom: vi.fn(),
  resolveMistake: vi.fn(),
  replyToMyTicket: vi.fn(),
  studentGet: vi.fn(),
  submitAssignment: vi.fn(),
  getAssessmentAttempt: vi.fn(),
}))

vi.mock('../src/student/studentApi', () => ({ ...studentApiMocks }))
vi.mock('../src/content/MathRenderer', () => ({ default: ({ content }: { content: string }) => <span>{content}</span> }))
vi.mock('../src/content/MathEditor', () => ({ default: ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => <label>{label}<textarea value={value} onChange={e => onChange(e.target.value)} /></label> }))

import ContentAssessmentsPage from '../src/content/ContentAssessmentsPage'
import TeacherAssignmentsPage from '../src/teacher/TeacherAssignmentsPage'
import TeacherAnalyticsPage from '../src/teacher/TeacherAnalyticsPage'
import TeacherGradingPage from '../src/teacher/TeacherGradingPage'
import TeacherExamResultsPage from '../src/teacher/TeacherExamResultsPage'
import { Assignments as StudentAssignmentsPage } from '../src/student/StudentSelfServicePages'
import StudentCoursesPage from '../src/student/StudentCoursesPage'
import TeacherCourseAnnouncements from '../src/teacher/TeacherCourseAnnouncements'
import TeacherCoursesPage from '../src/teacher/TeacherCoursesPage'
import TeacherCourseDetailPage from '../src/teacher/TeacherCourseDetailPage'
import TeacherAssignmentsPage from '../src/teacher/TeacherAssignmentsPage'
import TeacherMaterialsPage from '../src/teacher/TeacherMaterialsPage'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

describe('PERF04 Server-side Pagination & Empty Page Handling', () => {
  it('Teacher publishes a Course announcement and sees it in the Course list', async () => {
    contentMocks.contentRequest.mockImplementation(async (url: string, options?: RequestInit) => {
      if (url.includes('?courseId=')) return []
      if (options?.method === 'POST') return { id: 'notice-1', title: 'Lịch học', body: 'Tuần sau học trực tuyến', isPinned: true, createdAt: '2026-12-13T10:00:00Z' }
      return []
    })
    render(<TeacherCourseAnnouncements courseId="course-1" courseTitle="Toán 12" onClose={vi.fn()} />)
    await screen.findByText('Chưa có thông báo nào.')
    fireEvent.change(screen.getByLabelText('Tiêu đề'), { target: { value: 'Lịch học' } })
    fireEvent.change(screen.getByLabelText('Nội dung'), { target: { value: 'Tuần sau học trực tuyến' } })
    fireEvent.click(screen.getByLabelText('Ghim thông báo lên đầu'))
    fireEvent.click(screen.getByRole('button', { name: 'Đăng thông báo' }))
    await screen.findByText('Đã ghim · Lịch học')
    expect(contentMocks.contentRequest).toHaveBeenCalledWith('/api/v1/teacher/workspace/announcements', expect.objectContaining({ method: 'POST', body: JSON.stringify({ courseId: 'course-1', title: 'Lịch học', body: 'Tuần sau học trực tuyến', isPinned: true }) }))
  })
  it('Teacher analytics reads course enrollment and grading metrics from the owned Course API', async () => {
    const onOpenSubmissions = vi.fn()
    const onOpenGrades = vi.fn()
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/teacher/courses') return { items: [{ id: 'course-1', title: 'Toán 12', status: 'approved' }] }
      if (url === '/api/v1/teacher/courses/course-1/analytics') return { courseId: 'course-1', title: 'Toán 12', status: 'approved', enrolledStudents: 12, activeAssignments: 4, assignmentsWithSubmissions: 3, submissionsAwaitingGrade: 2, gradedSubmissions: 8, averagePublishedScore: 7.5, publishedExams: 1 }
      return { items: [] }
    })
    render(<TeacherAnalyticsPage onOpenSubmissions={onOpenSubmissions} onOpenGrades={onOpenGrades} />)
    await screen.findByText('12')
    expect(screen.getByText('3 bài đã có bài nộp')).toBeTruthy()
    expect((screen.getByLabelText('Tỷ lệ bài nộp đã chấm') as HTMLProgressElement).value).toBe(8)
    expect(contentMocks.contentRequest).toHaveBeenCalledWith('/api/v1/teacher/courses/course-1/analytics', expect.anything())
    expect(contentMocks.contentRequest).not.toHaveBeenCalledWith('/api/v1/teacher/classrooms', expect.anything())
    fireEvent.click(screen.getByRole('button', { name: 'Xem bài nộp chờ chấm' }))
    expect(onOpenSubmissions).toHaveBeenCalledWith('course-1')
    fireEvent.click(screen.getByRole('button', { name: 'Xem điểm đã chấm' }))
    expect(onOpenGrades).toHaveBeenCalledWith('course-1')
  })

  it('Teacher Course list keeps row actions minimal and routes deep actions via detail or overflow menu', async () => {
    const onOpenCourseDetail = vi.fn()
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/teacher/courses') return { items: [{ id: 'course-1', title: 'Toán 12 nâng cao', description: 'Hàm số', subject: 'Toán', grade: '12', priceVnd: 300000, status: 'approved', updatedAt: '2026-12-13T10:00:00Z' }] }
      return []
    })
    render(<TeacherCoursesPage onOpenCourseDetail={onOpenCourseDetail} />)
    const viewDetail = await screen.findByRole('button', { name: 'Xem chi tiết' })
    expect(screen.queryByRole('button', { name: 'Học liệu' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Bài tập và kiểm tra' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Phân tích' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Hoàn thành' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Hủy và hoàn tiền' })).toBeNull()

    fireEvent.click(viewDetail)
    expect(onOpenCourseDetail).toHaveBeenCalledWith('course-1', undefined)

    fireEvent.click(screen.getByRole('button', { name: 'Thao tác khác cho Toán 12 nâng cao' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Học liệu' }))
    expect(onOpenCourseDetail).toHaveBeenCalledWith('course-1', 'materials')

    fireEvent.click(screen.getByRole('button', { name: 'Thao tác khác cho Toán 12 nâng cao' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Phân tích' }))
    expect(onOpenCourseDetail).toHaveBeenCalledWith('course-1', 'analytics')
  })

  it('Teacher assignment workspace keeps the selected Course from its route', async () => {
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/teacher/courses') return { items: [{ id: 'course-1', title: 'Toán 12 A1', status: 'approved' }] }
      if (url === '/api/v1/teacher/workspace/assessment-sources') return []
      if (url.startsWith('/api/v1/assignments')) return { items: [], totalCount: 0, page: 1, pageSize: 20 }
      if (url.startsWith('/api/v1/teacher/workspace/exams')) return { items: [], totalCount: 0, page: 1, pageSize: 20 }
      return []
    })
    render(<TeacherAssignmentsPage initialCourseId="course-1" />)
    await screen.findByRole('tab', { name: /^Bài tập \(/ })
    await waitFor(() => expect(contentMocks.contentRequest).toHaveBeenCalledWith(expect.stringContaining('courseId=course-1'), expect.anything()))
    expect((screen.getByLabelText('Lọc theo khóa học') as HTMLSelectElement).value).toBe('course-1')
  })

  it('Teacher material workspace opens filtered to its selected approved Course', async () => {
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/teacher/courses') return { items: [{ id: 'course-1', title: 'Toán 12 A1', status: 'approved' }, { id: 'course-2', title: 'Toán 12 B1', status: 'approved' }] }
      if (url === '/api/v1/teacher/workspace/materials') return [
        { id: 'm-1', courseId: 'course-1', title: 'Đạo hàm', category: 'lecture_note', fileName: 'dao-ham.pdf', mimeType: 'application/pdf', fileSizeBytes: 1024, isRevoked: false, createdAt: '2026-12-13T10:00:00Z' },
        { id: 'm-2', courseId: 'course-2', title: 'Tích phân', category: 'lecture_note', fileName: 'tich-phan.pdf', mimeType: 'application/pdf', fileSizeBytes: 1024, isRevoked: false, createdAt: '2026-12-13T10:00:00Z' },
      ]
      if (url === '/api/v1/teacher/workspace/assessment-sources') return []
      return []
    })
    render(<TeacherMaterialsPage initialCourseId="course-1" />)
    await screen.findByText('Đạo hàm')
    expect(screen.queryByText('Tích phân')).toBeNull()
    expect((screen.getByLabelText('Lọc học liệu theo khóa học') as HTMLSelectElement).value).toBe('course-1')
    expect((screen.getByLabelText('Khóa học *') as HTMLSelectElement).value).toBe('course-1')
  })

  it('Teacher Course analytics links to published grades when there is no work awaiting review', async () => {
    const onOpenSubmissions = vi.fn()
    const onOpenGrades = vi.fn()
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/teacher/courses') return { items: [{ id: 'course-1', title: 'Toán 12', status: 'approved' }] }
      if (url === '/api/v1/teacher/courses/course-1/analytics') return { courseId: 'course-1', title: 'Toán 12', status: 'approved', enrolledStudents: 5, activeAssignments: 2, assignmentsWithSubmissions: 2, submissionsAwaitingGrade: 0, gradedSubmissions: 6, averagePublishedScore: 8, publishedExams: 1 }
      return { items: [] }
    })
    render(<TeacherAnalyticsPage onOpenSubmissions={onOpenSubmissions} onOpenGrades={onOpenGrades} />)
    await screen.findByText('6 bài đã chấm')
    expect(screen.queryByRole('button', { name: 'Xem bài nộp chờ chấm' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Xem điểm đã chấm' }))
    expect(onOpenGrades).toHaveBeenCalledWith('course-1')
    expect(onOpenSubmissions).not.toHaveBeenCalled()
  })

  it('Teacher Course editor keeps validation errors inside the open modal', async () => {
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/teacher/courses') return { items: [] }
      return []
    })
    render(<TeacherCoursesPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Tạo khóa học' }))
    const dialog = await screen.findByRole('dialog', { name: 'Tạo khóa học mới' })
    fireEvent.change(screen.getByLabelText(/Tên khóa học/), { target: { value: 'Khóa Toán' } })
    fireEvent.change(dialog.querySelector<HTMLInputElement>('#course-price')!, { target: { value: '100000001' } })
    fireEvent.submit(dialog.querySelector('form')!)
    expect((await screen.findByRole('alert')).textContent).toContain('Giá khóa học phải là số nguyên')
    expect(dialog.textContent).toContain('Giá khóa học phải là số nguyên')
  })

  it('Teacher sees the exact held tuition total before completing a Course in Course Detail', async () => {
    contentMocks.contentRequest.mockImplementation(async (url: string, options?: RequestInit) => {
      if (url === '/api/v1/teacher/courses') return { items: [{ id: 'course-1', title: 'Toán 12 nâng cao', description: 'Mô tả khóa học', subject: 'Toán', grade: '12', priceVnd: 300000, status: 'approved', updatedAt: '2026-12-13T10:00:00Z' }] }
      if (url === '/api/v1/teacher/courses/course-1/enrollments') return { items: [
        { id: 1, studentName: 'Học viên A', tuitionVnd: 250000, status: 'active', enrolledAt: '2026-12-01T00:00:00Z' },
        { id: 2, studentName: 'Học viên B', tuitionVnd: 125000, status: 'active', enrolledAt: '2026-12-02T00:00:00Z' },
        { id: 3, studentName: 'Học viên C', tuitionVnd: 500000, status: 'settled', enrolledAt: '2026-12-03T00:00:00Z' },
        { id: 4, studentName: 'Học viên D', tuitionVnd: 800000, status: 'refunded', enrolledAt: '2026-12-04T00:00:00Z' },
      ] }
      if (url === '/api/v1/teacher/courses/course-1/complete' && options?.method === 'POST') return { status: 'completed' }
      return []
    })
    render(<TeacherCourseDetailPage courseId="course-1" onBack={vi.fn()} />)
    const openConfirmation = await screen.findByRole('button', { name: 'Hoàn thành khóa học' })
    expect(screen.getByRole('tab', { name: 'Tổng quan' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Học liệu' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Bài tập & kiểm tra' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Học viên & học phí' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Thông báo' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Phân tích' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Hoàn tiền / hủy khóa' })).toBeTruthy()

    openConfirmation.focus()
    fireEvent.click(openConfirmation)
    await screen.findByRole('dialog')
    expect(screen.getByText('375.000 ₫')).toBeTruthy()
    expect(screen.getByText('Học phí sẽ quyết toán')).toBeTruthy()
    const closeConfirmation = screen.getByRole('button', { name: 'Đóng xác nhận' })
    const confirmCompletion = screen.getByRole('button', { name: 'Xác nhận hoàn thành' })
    closeConfirmation.focus()
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(confirmCompletion)
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(document.activeElement).toBe(closeConfirmation)
    fireEvent.click(screen.getByRole('button', { name: 'Quay lại' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(openConfirmation)
    fireEvent.click(openConfirmation)
    await screen.findByRole('dialog')
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận hoàn thành' }))
    await screen.findByText('Đã hoàn thành khóa học và quyết toán học phí đang giữ.')
    expect(contentMocks.contentRequest).toHaveBeenCalledWith('/api/v1/teacher/courses/course-1/complete', expect.objectContaining({ method: 'POST' }))
  })

  it('Teacher analytics opens on the Course selected in its route', async () => {
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/teacher/courses') return { items: [{ id: 'course-1', title: 'Toán 12 A', status: 'approved' }, { id: 'course-2', title: 'Toán 12 B', status: 'approved' }] }
      if (url === '/api/v1/teacher/courses/course-2/analytics') return { courseId: 'course-2', title: 'Toán 12 B', status: 'approved', enrolledStudents: 5, activeAssignments: 2, assignmentsWithSubmissions: 1, submissionsAwaitingGrade: 0, gradedSubmissions: 3, averagePublishedScore: 8, publishedExams: 1 }
      return { items: [] }
    })
    render(<TeacherAnalyticsPage initialCourseId="course-2" />)
    await screen.findByText('5')
    expect((screen.getByLabelText('Chọn khóa học phân tích') as HTMLSelectElement).value).toBe('course-2')
    expect(contentMocks.contentRequest).toHaveBeenCalledWith('/api/v1/teacher/courses/course-2/analytics', expect.anything())
  })

  it('Teacher grading opens with the Course and pending status from analytics', async () => {
    window.history.replaceState({}, '', '/teacher/assessment?tab=submissions&courseId=course-1&status=submitted')
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/teacher/courses') return { items: [{ id: 'course-1', title: 'Toán 12' }] }
      return []
    })
    try {
      render(<TeacherGradingPage />)
      await waitFor(() => expect(contentMocks.contentRequest).toHaveBeenCalledWith('/api/v1/teacher/submissions?classId=course-1&status=submitted', expect.anything()))
      expect((screen.getByLabelText('Lọc theo khóa học') as HTMLSelectElement).value).toBe('course-1')
    } finally { window.history.replaceState({}, '', '/') }
  })

  it('Student course workspace separates discovery from enrolled courses and loads real enrollment records', async () => {
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/student/courses') return { items: [{ id: 'course-1', title: 'Toán nâng cao', description: 'Đại số', subject: 'Toán', grade: '12', priceVnd: 250000, teacherName: 'Cô An', startDate: '2027-01-10T00:00:00Z', maxStudents: 20, enrolledCount: 4 }] }
      if (url === '/api/v1/wallet') return { balanceVnd: 300000 }
      if (url === '/api/v1/student/courses/enrolled') return { items: [
        { enrollmentId: 'enr-1', courseId: 'course-1', id: 'course-1', title: 'Toán nâng cao', description: 'Đại số', subject: 'Toán', grade: '12', priceVnd: 250000, tuitionVnd: 250000, status: 'active', enrolledAt: '2026-12-01T00:00:00Z', startDate: '2027-01-10T00:00:00Z', endDate: '2027-04-30T00:00:00Z', teacherName: 'Cô An' },
        { enrollmentId: 'enr-2', courseId: 'course-2', id: 'course-2', title: 'Hình học không gian', description: 'Vector và tọa độ', subject: 'Toán', grade: '12', priceVnd: 150000, tuitionVnd: 150000, status: 'settled', enrolledAt: '2026-12-02T00:00:00Z', teacherName: 'Thầy Bình' },
      ] }
      return {}
    })
    render(<StudentCoursesPage />)
    await screen.findByText('Toán nâng cao')
    expect(screen.getByText(/Cô An/)).toBeTruthy()
    fireEvent.click(screen.getByRole('tab', { name: 'Khóa học của tôi' }))
    expect(await screen.findAllByRole('button', { name: 'Xem nội dung khóa học' })).toHaveLength(2)
    expect(screen.getByText('Đã đăng ký')).toBeTruthy()
    expect(screen.getAllByText(/Thời gian học/)).toHaveLength(2)
    const enrolledSearch = screen.getByRole('searchbox', { name: 'Tìm khóa học đã đăng ký' })
    fireEvent.change(enrolledSearch, { target: { value: 'Bình' } })
    expect(screen.getByText('Hình học không gian')).toBeTruthy()
    expect(screen.queryByText('Toán nâng cao')).toBeNull()
    expect(screen.getByText('1 / 2 khóa học phù hợp')).toBeTruthy()
    fireEvent.change(enrolledSearch, { target: { value: 'không khớp' } })
    await screen.findByText('Không tìm thấy khóa học phù hợp')
    fireEvent.click(screen.getByRole('button', { name: 'Xóa nội dung tìm kiếm' }))
    expect(screen.getByText('Toán nâng cao')).toBeTruthy()
    expect(contentMocks.contentRequest).toHaveBeenCalledWith('/api/v1/student/courses/enrolled')
  })

  it('Student Course discovery searches the real catalog and offers a clear empty-state recovery', async () => {
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/student/courses') return { items: [
        { id: 'course-1', title: 'Đại số nâng cao', description: 'Hàm số và phương trình', subject: 'Toán', grade: '12', priceVnd: 100000, teacherName: 'Cô An' },
        { id: 'course-2', title: 'Hình học không gian', description: 'Vector và tọa độ', subject: 'Toán', grade: '12', priceVnd: 150000, teacherName: 'Thầy Bình' },
      ] }
      if (url === '/api/v1/wallet') return { balanceVnd: 200000 }
      return {}
    })
    render(<StudentCoursesPage />)
    await screen.findByText('Đại số nâng cao')
    fireEvent.change(screen.getByRole('searchbox', { name: 'Tìm khóa học theo tên, mô tả hoặc giáo viên' }), { target: { value: 'Thầy Bình' } })
    expect(screen.getByText('Hình học không gian')).toBeTruthy()
    expect(screen.queryByText('Đại số nâng cao')).toBeNull()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Tìm khóa học theo tên, mô tả hoặc giáo viên' }), { target: { value: 'không có khóa phù hợp' } })
    await screen.findByText('Không tìm thấy khóa học phù hợp')
    fireEvent.click(screen.getByRole('button', { name: 'Xóa nội dung tìm kiếm' }))
    expect(screen.getByText('Đại số nâng cao')).toBeTruthy()
    expect(screen.getByText('Hình học không gian')).toBeTruthy()
  })

  it('Student Course detail never reuses a stale wallet balance after a failed wallet request', async () => {
    let walletCalls = 0
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/student/courses') return { items: [{ id: 'course-1', title: 'Toán chuyên đề', description: '', subject: 'Toán', grade: '12', priceVnd: 100000 }] }
      if (url === '/api/v1/wallet') {
        walletCalls++
        if (walletCalls === 1) return { balanceVnd: 0 }
        throw new Error('Ví tạm thời không khả dụng')
      }
      if (url === '/api/v1/student/courses/enrolled') return { items: [] }
      if (url === '/api/v1/student/courses/course-1') return { id: 'course-1', title: 'Toán chuyên đề', description: '', subject: 'Toán', grade: '12', priceVnd: 100000 }
      return {}
    })
    render(<StudentCoursesPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Xem chi tiết' }))
    await screen.findByRole('dialog')
    expect(screen.queryByText(/Số dư ví/)).toBeNull()
    const enrollButton = screen.getByRole('button', { name: 'Đăng ký và thanh toán bằng ví' })
    expect(enrollButton).toHaveProperty('disabled', false)
  })

  it('Student can retry a failed Course grade request without reloading course enrollment', async () => {
    let gradeRequests = 0
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/student/courses') return { items: [] }
      if (url === '/api/v1/wallet') return { balanceVnd: 0 }
      if (url === '/api/v1/student/courses/enrolled') return { items: [{ enrollmentId: 'enr-1', courseId: 'course-1', title: 'Toán nâng cao', description: '', subject: 'Toán', grade: '12', tuitionVnd: 0, status: 'active', enrolledAt: '2026-12-01T00:00:00Z' }] }
      if (url === '/api/v1/student/courses/course-1/grades') {
        gradeRequests++
        if (gradeRequests === 1) throw new Error('Tạm thời chưa tải được bảng điểm')
        return { items: [{ assignmentId: 'assignment-1', assignmentTitle: 'Bài tập chương 1', score: 8, maxScore: 10 }] }
      }
      return {}
    })
    render(<StudentCoursesPage initialTab="mine" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Bảng điểm' }))
    await screen.findByText('Tạm thời chưa tải được bảng điểm')
    fireEvent.click(screen.getByRole('button', { name: 'Tải lại bảng điểm' }))
    await screen.findByText('Bài tập chương 1:')
    expect(gradeRequests).toBe(2)
    expect(contentMocks.contentRequest).toHaveBeenCalledTimes(5)
  })

  it('Student course workspace opens the selected exam with its Course context', async () => {
    const openExams = vi.fn()
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/student/courses') return { items: [] }
      if (url === '/api/v1/wallet') return { balanceVnd: 0 }
      if (url === '/api/v1/student/courses/enrolled') return { items: [{ enrollmentId: 'enr-1', courseId: 'course-1', id: 'course-1', title: 'Toán nâng cao', description: '', subject: 'Toán', grade: '12', priceVnd: 0, tuitionVnd: 0, status: 'active', enrolledAt: '2026-12-01T00:00:00Z' }] }
      if (url === '/api/v1/student/courses/course-1') return { id: 'course-1', title: 'Toán nâng cao', description: '', subject: 'Toán', grade: '12', priceVnd: 200000 }
      if (url === '/api/v1/student/courses/course-1/workspace') return { courseId: 'course-1', title: 'Toán nâng cao', enrollmentStatus: 'active', notices: [], materials: [{ id: 'link', title: 'Video bài giảng', category: 'external_link', fileName: '', storagePathOrUrl: 'https://example.test/lesson' }, { id: 'bad', title: 'Liên kết cũ', category: 'external_link', fileName: '', storagePathOrUrl: '' }], assignments: [], exams: [{ id: 'exam-1', title: 'Kiểm tra chương 1', durationMinutes: 30, resultsPublished: false }, { id: 'exam-upcoming', title: 'Kiểm tra sắp mở', openAt: '2999-01-01T00:00:00Z', durationMinutes: 20, resultsPublished: false }, { id: 'exam-closed', title: 'Kiểm tra đã đóng', closeAt: '2000-01-01T00:00:00Z', durationMinutes: 20, resultsPublished: true }, { id: 'exam-invalid', title: 'Kiểm tra sai lịch', openAt: '2999-01-01T00:00:00Z', closeAt: '2000-01-01T00:00:00Z', durationMinutes: 20, resultsPublished: false }], examResults: [] }
      return {}
    })

    render(<StudentCoursesPage initialTab="mine" openExams={openExams} />)
    const openCourse = await screen.findByRole('button', { name: 'Xem nội dung khóa học' })
    await waitFor(() => expect(openCourse.hasAttribute('disabled')).toBe(false))
    openCourse.focus()
    fireEvent.click(openCourse)
    await waitFor(() => expect(contentMocks.contentRequest).toHaveBeenCalledWith('/api/v1/student/courses/course-1/workspace'))
    await screen.findByRole('dialog')
    expect(document.body.style.overflow).toBe('hidden')
    fireEvent.click(screen.getByRole('button', { name: 'Học liệu' }))
    expect(document.activeElement?.getAttribute('data-course-section')).toBe('materials')
    expect(screen.getByRole('link', { name: 'Mở liên kết' }).getAttribute('href')).toBe('https://example.test/lesson')
    expect(screen.getByText('Liên kết không khả dụng')).toBeTruthy()
    expect(screen.queryByText(/Số dư ví còn thiếu/)).toBeNull()
    expect(screen.getByRole('dialog').textContent).toMatch(/\d{1,2}:\d{2}/)
    fireEvent.click(await screen.findByRole('button', { name: 'Kiểm tra Kiểm tra chương 1: Đang mở' }))

    expect(openExams).toHaveBeenCalledWith('exam-1', 'course-1')
    expect(screen.getByRole('button', { name: /^Kiểm tra Kiểm tra sắp mở:/ })).toHaveProperty('disabled', true)
    expect(screen.getByRole('button', { name: 'Kiểm tra Kiểm tra đã đóng: Đã hết thời gian' })).toHaveProperty('disabled', true)
    expect(screen.getByRole('button', { name: 'Kiểm tra Kiểm tra sai lịch: Lịch kiểm tra không hợp lệ' })).toHaveProperty('disabled', true)
    expect(screen.getByRole('button', { name: 'Kiểm tra Kiểm tra chương 1: Đang mở' })).toHaveProperty('disabled', false)
    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.body.style.overflow).toBe('')
    expect(document.activeElement).toBe(openCourse)
  })

  it('Student Course workspace offers the right next action for each assignment state', async () => {
    const openAssignment = vi.fn()
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/student/courses') return { items: [] }
      if (url === '/api/v1/student/courses/enrolled') return { items: [{ enrollmentId: 'enr-1', courseId: 'course-1', title: 'Toán nâng cao', description: '', subject: 'Toán', grade: '12', tuitionVnd: 0, status: 'active', enrolledAt: '2026-12-01T00:00:00Z' }] }
      if (url === '/api/v1/student/courses/course-1') return { id: 'course-1', title: 'Toán nâng cao', description: '', subject: 'Toán', grade: '12', priceVnd: 0 }
      if (url === '/api/v1/student/courses/course-1/workspace') return { courseId: 'course-1', title: 'Toán nâng cao', enrollmentStatus: 'active', notices: [], materials: [], assignments: [
        { id: 'new', title: 'Bài mới', dueDate: '2026-12-30T10:00:00Z', maxScore: 10, status: 'active' },
        { id: 'draft', title: 'Bản đang làm', dueDate: '2026-12-30T10:00:00Z', maxScore: 10, status: 'active', submissionStatus: 'draft' },
        { id: 'submitted', title: 'Đã gửi', dueDate: '2026-12-30T10:00:00Z', maxScore: 10, status: 'active', submissionStatus: 'submitted' },
        { id: 'graded', title: 'Đã chấm', dueDate: '2026-12-30T10:00:00Z', maxScore: 10, status: 'active', submissionStatus: 'graded', score: 9, feedback: 'Tốt' },
      ], exams: [], examResults: [] }
      return {}
    })
    render(<StudentCoursesPage initialTab="mine" openAssignment={openAssignment} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Xem nội dung khóa học' }))
    await screen.findByRole('dialog')
    expect(screen.getByRole('button', { name: 'Mở và nộp bài · Bài mới' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Tiếp tục bản nháp · Bản đang làm' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Xem bài đã nộp · Đã gửi' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Xem nhận xét · Đã chấm' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục bản nháp · Bản đang làm' }))
    expect(openAssignment).toHaveBeenCalledWith('draft')
  })

  it('Student Course detail ignores a slower response from an earlier selected Course', async () => {
    const resolvers: Record<string, (course: unknown) => void> = {}
    contentMocks.contentRequest.mockImplementation((url: string) => {
      if (url === '/api/v1/student/courses') return Promise.resolve({ items: [
        { id: 'course-1', title: 'Khóa Toán một', description: '', subject: 'Toán', grade: '12', priceVnd: 0 },
        { id: 'course-2', title: 'Khóa Toán hai', description: '', subject: 'Toán', grade: '12', priceVnd: 0 },
      ] })
      if (url === '/api/v1/student/courses/enrolled') return Promise.resolve({ items: [] })
      if (url === '/api/v1/wallet') return Promise.resolve({ balanceVnd: 100000 })
      if (url.endsWith('/course-1')) return new Promise<unknown>(resolve => { resolvers['course-1'] = resolve })
      if (url.endsWith('/course-2')) return new Promise<unknown>(resolve => { resolvers['course-2'] = resolve })
      return Promise.resolve({})
    })
    render(<StudentCoursesPage />)
    const detailButtons = await screen.findAllByRole('button', { name: 'Xem chi tiết' })
    fireEvent.click(detailButtons[0])
    await waitFor(() => expect(contentMocks.contentRequest).toHaveBeenCalledWith('/api/v1/student/courses/course-1'))
    fireEvent.click(detailButtons[1])
    await waitFor(() => expect(contentMocks.contentRequest).toHaveBeenCalledWith('/api/v1/student/courses/course-2'))
    await act(async () => resolvers['course-2']({ id: 'course-2', title: 'Khóa Toán hai', description: '', subject: 'Toán', grade: '12', priceVnd: 0 }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog.textContent).toContain('Khóa Toán hai')
    await act(async () => resolvers['course-1']({ id: 'course-1', title: 'Khóa Toán một', description: '', subject: 'Toán', grade: '12', priceVnd: 0 }))
    expect(dialog.textContent).toContain('Khóa Toán hai')
    expect(dialog.textContent).not.toContain('Khóa Toán một')
  })

  it('Student Course material downloads show progress and keep failures inside the material section', async () => {
    let rejectDownload: (reason: Error) => void = () => undefined
    const authFetch = vi.spyOn(authModule, 'authenticatedFetch').mockImplementation(() => new Promise<Response>((_, reject) => { rejectDownload = reject as (reason: Error) => void }))
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/student/courses') return { items: [] }
      if (url === '/api/v1/student/courses/enrolled') return { items: [{ enrollmentId: 'enr-1', courseId: 'course-1', title: 'Toán nâng cao', description: '', subject: 'Toán', grade: '12', tuitionVnd: 0, status: 'active', enrolledAt: '2026-12-01T00:00:00Z' }] }
      if (url === '/api/v1/student/courses/course-1') return { id: 'course-1', title: 'Toán nâng cao', description: '', subject: 'Toán', grade: '12', priceVnd: 0 }
      if (url === '/api/v1/student/courses/course-1/workspace') return { courseId: 'course-1', title: 'Toán nâng cao', enrollmentStatus: 'active', notices: [], materials: [{ id: 'material-1', title: 'Tài liệu chương 1', category: 'lecture_note', fileName: 'chuong-1.pdf', storagePathOrUrl: '/api/v1/learner/workspace/courses/course-1/materials/material-1/download' }], assignments: [], exams: [], examResults: [] }
      return {}
    })
    render(<StudentCoursesPage initialTab="mine" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Xem nội dung khóa học' }))
    await screen.findByRole('dialog')
    fireEvent.click(screen.getByRole('button', { name: /Học liệu/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Tải xuống' }))
    expect(screen.getByRole('button', { name: 'Đang tải…' }).hasAttribute('disabled')).toBe(true)
    expect(screen.getAllByRole('status').some(status => status.textContent?.includes('Đang tải học liệu'))).toBe(true)
    await act(async () => rejectDownload(new Error('Tệp tạm thời không khả dụng')))
    expect((await screen.findByRole('alert')).textContent).toContain('Tệp tạm thời không khả dụng')
    expect(authFetch).toHaveBeenCalledWith('/api/v1/learner/workspace/courses/course-1/materials/material-1/download', expect.anything())
    expect(screen.getByRole('button', { name: 'Tải xuống' }).hasAttribute('disabled')).toBe(false)
  })

  it('Opening an enrolled Course from discovery opens learning content without offering enrollment', async () => {
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/student/courses') return { items: [{ id: 'course-1', title: 'Khóa đã học', description: '', subject: 'Toán', grade: '12', priceVnd: 200000 }] }
      if (url === '/api/v1/student/courses/enrolled') return { items: [{ enrollmentId: 'enr-1', courseId: 'course-1', title: 'Khóa đã học', description: '', subject: 'Toán', grade: '12', tuitionVnd: 200000, status: 'active', enrolledAt: '2026-12-01T00:00:00Z' }] }
      if (url === '/api/v1/student/courses/course-1') return { id: 'course-1', title: 'Khóa đã học', description: '', subject: 'Toán', grade: '12', priceVnd: 200000 }
      if (url === '/api/v1/student/courses/course-1/workspace') return { courseId: 'course-1', title: 'Khóa đã học', enrollmentStatus: 'active', notices: [], materials: [], assignments: [], exams: [], examResults: [] }
      if (url === '/api/v1/wallet') return { balanceVnd: 0 }
      return {}
    })
    render(<StudentCoursesPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Xem chi tiết' }))
    await screen.findByLabelText('Không gian học tập khóa học')
    expect(screen.queryByRole('button', { name: /Đăng ký và thanh toán/ })).toBeNull()
    expect(screen.queryByText(/Số dư ví còn thiếu/)).toBeNull()
    expect(screen.getByText(/Đã được giữ an toàn đến khi khóa học hoàn thành/)).toBeTruthy()
  })

  it('An enrolled Course remains accessible when its workspace is temporarily unavailable', async () => {
    let workspaceCalls = 0
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/student/courses') return { items: [] }
      if (url === '/api/v1/wallet') return { balanceVnd: 0 }
      if (url === '/api/v1/student/courses/enrolled') return { items: [{ enrollmentId: 'enr-1', courseId: 'course-1', title: 'Khóa đã đăng ký', description: 'Mô tả', subject: 'Toán', grade: '12', tuitionVnd: 200000, status: 'active', enrolledAt: '2026-12-01T00:00:00Z' }] }
      if (url === '/api/v1/student/courses/course-1') throw new Error('Chi tiết tạm thời không tải được')
      if (url === '/api/v1/student/courses/course-1/workspace') {
        workspaceCalls++
        if (workspaceCalls === 1) throw new Error('Nội dung đang tạm thời gián đoạn')
        return { courseId: 'course-1', title: 'Khóa đã đăng ký', enrollmentStatus: 'active', notices: [], materials: [], assignments: [], exams: [], examResults: [] }
      }
      return {}
    })

    render(<StudentCoursesPage initialTab="mine" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Xem nội dung khóa học' }))
    await screen.findByRole('dialog')
    await screen.findByText('Nội dung đang tạm thời gián đoạn')
    expect(screen.getByRole('dialog').querySelector('h2')?.textContent).toBe('Khóa đã đăng ký')
    expect(screen.queryByRole('button', { name: /Đăng ký/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Tải lại nội dung khóa học' }))
    await screen.findByLabelText('Không gian học tập khóa học')
    expect(workspaceCalls).toBe(2)
    expect(screen.queryByRole('button', { name: /Đăng ký/ })).toBeNull()
  })

  it('An enrolled Course keeps its schedule and objectives when catalog details are unavailable', async () => {
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/student/courses') return { items: [] }
      if (url === '/api/v1/wallet') return { balanceVnd: 0 }
      if (url === '/api/v1/student/courses/enrolled') return { items: [{ enrollmentId: 'enr-1', courseId: 'course-1', title: 'Khóa đã đăng ký', description: 'Mô tả khóa', subject: 'Toán', grade: '12', tuitionVnd: 200000, status: 'active', enrolledAt: '2026-12-01T00:00:00Z', startDate: '2027-01-10T00:00:00Z', endDate: '2027-04-30T00:00:00Z', scheduleJson: 'Thứ 3 · 19:00–20:00', learningObjectives: 'Nắm vững phương trình lượng giác', maxStudents: 18 }] }
      if (url === '/api/v1/student/courses/course-1') throw new Error('Khóa học hiện không có trong catalog')
      if (url === '/api/v1/student/courses/course-1/workspace') return { courseId: 'course-1', title: 'Khóa đã đăng ký', enrollmentStatus: 'active', notices: [], materials: [], assignments: [], exams: [], examResults: [] }
      return {}
    })
    render(<StudentCoursesPage initialTab="mine" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Xem nội dung khóa học' }))
    await screen.findByRole('dialog')
    expect(screen.getByText('Nắm vững phương trình lượng giác')).toBeTruthy()
    expect(screen.getByRole('dialog').textContent).toContain('Thứ 3 · 19:00–20:00')
    expect(screen.getByText(/Tối đa 18 học viên/)).toBeTruthy()
  })

  it('After enrollment the learner can open the Course workspace', async () => {
    let enrolled = false
    contentMocks.contentRequest.mockImplementation(async (url: string, options?: RequestInit) => {
      if (url === '/api/v1/student/courses') return { items: [{ id: 'course-1', title: 'Khóa mới', description: '', subject: 'Toán', grade: '12', priceVnd: 0 }] }
      if (url === '/api/v1/student/courses/enrolled') return { items: enrolled ? [{ enrollmentId: 'enr-1', courseId: 'course-1', title: 'Khóa mới', description: '', subject: 'Toán', grade: '12', tuitionVnd: 0, status: 'active', enrolledAt: '2026-12-01T00:00:00Z' }] : [] }
      if (url === '/api/v1/student/courses/course-1/enroll' && options?.method === 'POST') { enrolled = true; return {} }
      if (url === '/api/v1/student/courses/course-1') return { id: 'course-1', title: 'Khóa mới', description: '', subject: 'Toán', grade: '12', priceVnd: 0 }
      if (url === '/api/v1/student/courses/course-1/workspace') return { courseId: 'course-1', title: 'Khóa mới', enrollmentStatus: 'active', notices: [], materials: [], assignments: [], exams: [], examResults: [] }
      if (url === '/api/v1/wallet') return { balanceVnd: 0 }
      return {}
    })
    render(<StudentCoursesPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Xem chi tiết' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Đăng ký miễn phí' }))
    const open = await screen.findByRole('button', { name: 'Vào không gian khóa học' })
    await waitFor(() => expect(open.hasAttribute('disabled')).toBe(false))
    fireEvent.click(open)
    await screen.findByLabelText('Không gian học tập khóa học')
    expect(screen.queryByRole('button', { name: 'Đăng ký miễn phí' })).toBeNull()
  })

  it('Teacher grading filters include owned courses even before any assignment has submissions', async () => {
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/teacher/courses') return { items: [{ id: 'course-1', title: 'Toán 12 nâng cao' }] }
      if (url.startsWith('/api/v1/teacher/submissions') || url.startsWith('/api/v1/teacher/grades')) return []
      return []
    })
    render(<TeacherGradingPage />)
    const filter = await screen.findByLabelText('Lọc theo khóa học')
    expect(screen.getByRole('option', { name: 'Toán 12 nâng cao' })).toBeTruthy()
    fireEvent.change(filter, { target: { value: 'course-1' } })
    await waitFor(() => {
      expect(contentMocks.contentRequest).toHaveBeenCalledWith('/api/v1/teacher/submissions?classId=course-1', expect.anything())
      expect(contentMocks.contentRequest).toHaveBeenCalledWith('/api/v1/teacher/grades?classId=course-1', expect.anything())
    })
    expect(contentMocks.contentRequest).not.toHaveBeenCalledWith('/api/v1/teacher/classrooms', expect.anything())
  })

  it('Teacher exam results can reach exams beyond the first 100', async () => {
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/teacher/workspace/exams?')) {
        const page = Number(new URL(url, 'http://localhost').searchParams.get('page'))
        return { items: [{ id: `ex-${page}`, title: `Đề trang ${page}`, classroomId: 'cls1', courseId: 'course-1', scopeName: 'Toán 12', durationMinutes: 45, status: 'published', publishResults: false }], totalCount: 101, page, pageSize: 20 }
      }
      return []
    })
    render(<TeacherExamResultsPage />)
    await screen.findByText('Đề trang 1')
    for (let page = 2; page <= 6; page++) {
      fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }))
      await screen.findByText(`Đề trang ${page}`)
    }
    expect(contentMocks.contentRequest).toHaveBeenCalledWith('/api/v1/teacher/workspace/exams?page=6&pageSize=20')
    expect(contentMocks.contentRequest).not.toHaveBeenCalledWith('/api/v1/teacher/classrooms', expect.anything())
    expect(screen.getByText('Toán 12')).toBeTruthy()
  }, 15000)

  it('Teacher assessment results show learner name and localized ten-point score', async () => {
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/teacher/workspace/exams?')) return { items: [{ id: 'exam-1', title: 'Đề Toán', courseId: 'course-1', scopeName: 'Toán 12', durationMinutes: 45, status: 'published', publishResults: true }], totalCount: 1, page: 1, pageSize: 20 }
      if (url === '/api/v1/teacher/workspace/exams/exam-1/results') return [{ id: 'result-1', studentName: 'Trần Bình', completionStatus: 'completed', scoreOutOfTen: 9.25, completedAt: '2026-12-13T10:00:00Z' }]
      return []
    })
    render(<TeacherExamResultsPage />)
    fireEvent.click(await screen.findByRole('button', { name: /Xem kết quả/ }))
    expect(await screen.findByText('Trần Bình')).toBeTruthy()
    expect(screen.getByText('Hoàn thành')).toBeTruthy()
    expect(screen.getByText('9,25')).toBeTruthy()
  })

  it('Teacher assessment results distinguish request failure from no submissions and allow retry', async () => {
    let fail = true
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url.startsWith('/api/v1/teacher/workspace/exams?')) return { items: [{ id: 'exam-1', title: 'Đề Toán', courseId: 'course-1', scopeName: 'Toán 12', durationMinutes: 45, status: 'published', publishResults: true }], totalCount: 1, page: 1, pageSize: 20 }
      if (url === '/api/v1/teacher/workspace/exams/exam-1/results') {
        if (fail) throw new Error('Không thể kết nối')
        return [{ id: 'result-1', studentName: 'Trần Bình', completionStatus: 'completed', scoreOutOfTen: 9.25, completedAt: '2026-12-13T10:00:00Z' }]
      }
      return []
    })
    render(<TeacherExamResultsPage />)
    fireEvent.click(await screen.findByRole('button', { name: /Xem kết quả/ }))
    expect((await screen.findByRole('alert')).textContent).toContain('Không thể kết nối')
    expect(screen.queryByText('Chưa có lượt làm bài.')).toBeNull()
    fail = false
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(await screen.findByText('Trần Bình')).toBeTruthy()
  })

  it('Teacher assessment results ignore a late response from a previously selected exam', async () => {
    const resolvers: Record<string, (rows: unknown[]) => void> = {}
    contentMocks.contentRequest.mockImplementation((url: string) => {
      if (url.startsWith('/api/v1/teacher/workspace/exams?')) return Promise.resolve({ items: [
        { id: 'exam-1', title: 'Đề thứ nhất', courseId: 'course-1', durationMinutes: 45, status: 'published', publishResults: true },
        { id: 'exam-2', title: 'Đề thứ hai', courseId: 'course-1', durationMinutes: 45, status: 'published', publishResults: true },
      ], totalCount: 2, page: 1, pageSize: 20 })
      if (url.endsWith('/exam-1/results')) return new Promise<unknown[]>(resolve => { resolvers['exam-1'] = resolve })
      if (url.endsWith('/exam-2/results')) return new Promise<unknown[]>(resolve => { resolvers['exam-2'] = resolve })
      return Promise.resolve([])
    })
    render(<TeacherExamResultsPage />)
    const resultButtons = await screen.findAllByRole('button', { name: /Xem kết quả/ })
    fireEvent.click(resultButtons[0])
    fireEvent.click(resultButtons[1])
    await act(async () => resolvers['exam-2']([{ id: 'result-2', studentName: 'Học sinh đề hai', completionStatus: 'completed', scoreOutOfTen: 9, completedAt: null }]))
    expect(await screen.findByText('Học sinh đề hai')).toBeTruthy()
    await act(async () => resolvers['exam-1']([{ id: 'result-1', studentName: 'Học sinh đề một', completionStatus: 'completed', scoreOutOfTen: 7, completedAt: null }]))
    expect(screen.getByText('Học sinh đề hai')).toBeTruthy()
    expect(screen.queryByText('Học sinh đề một')).toBeNull()
  })

  it('ContentAssessmentsPage sends paged params, resets to page 1 on filter change, and clamps empty page 2 after delete (21 -> 20)', async () => {
    let totalCount = 21
    contentMocks.contentRequest.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.startsWith('/api/v1/content/chapters')) return { items: [{ id: 'ch1', title: 'Chương 1' }], totalCount: 1 }
      if (url.startsWith('/api/v1/content/lessons')) return { items: [{ id: 'les1', title: 'Bài 1', chapterId: 'ch1' }], totalCount: 1 }
      if (init?.method === 'DELETE') {
        totalCount = 20
        return { archived: false }
      }
      if (url.startsWith('/api/v1/content/assessments')) {
        const parsed = new URL(url, 'http://localhost')
        const page = Number(parsed.searchParams.get('page') ?? '1')
        if (page === 2 && totalCount === 20) {
          return { items: [], totalCount: 20, page: 2, pageSize: 20 }
        }
        if (page === 2) {
          return {
            items: [{ id: 'asm-21', title: 'Đề số 21', assessmentPurpose: 'lesson_assessment', templateScope: 'lesson', status: 'draft', questionCount: 5, durationMinutes: 30, isUsed: false }],
            totalCount: 21,
            page: 2,
            pageSize: 20,
          }
        }
        return {
          items: [{ id: 'asm-1', title: 'Đề số 1', assessmentPurpose: 'lesson_assessment', templateScope: 'lesson', status: 'draft', questionCount: 5, durationMinutes: 30, isUsed: false }],
          totalCount,
          page: 1,
          pageSize: 20,
        }
      }
      return {}
    })

    render(<ContentAssessmentsPage />)

    await screen.findByText('Đề số 1')
    expect(contentMocks.contentRequest).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/content/assessments?assessmentPurpose=lesson_assessment&page=1&pageSize=20'),
      expect.anything(),
    )

    // Go to page 2 (item #21)
    fireEvent.click(screen.getByRole('button', { name: /Trang sau/i }))
    await screen.findByText('Đề số 21')
    await new Promise(resolve => setTimeout(resolve, 400))
    expect(screen.getByText('Đề số 21')).toBeTruthy()

    // Delete item #21 -> total becomes 20 -> page 2 returns empty -> clamps to page 1
    fireEvent.click(screen.getByRole('button', { name: /^Xóa$/i }))
    const confirmDeleteBtn = await screen.findByRole('button', { name: /Xác nhận xóa/i })
    fireEvent.click(confirmDeleteBtn)

    await screen.findByText('Đề số 1')
    expect(screen.getByText(/20 đề phù hợp/i)).toBeTruthy()
  })

  it('TeacherAssignmentsPage uses server-side pagination for assignments & exams and passes filters to backend', async () => {
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/teacher/courses') return { items: [{ id: 'course-1', title: 'Toán 12A1', status: 'approved' }] }
      if (url === '/api/v1/teacher/workspace/assessment-sources') return []
      if (url.startsWith('/api/v1/assignments')) {
        const parsed = new URL(url, 'http://localhost')
        const page = Number(parsed.searchParams.get('page') ?? '1')
        return {
          items: [{ id: `asg-${page}`, title: `Bài tập trang ${page}`, classroomId: 'cls1', classroomName: 'Toán 12A1', dueDate: '2026-12-30T10:00:00Z', maxScore: 10, status: 'active', submissionsCount: 2, totalStudents: 30 }],
          totalCount: 25,
          page,
          pageSize: 20,
        }
      }
      if (url.startsWith('/api/v1/teacher/workspace/exams')) {
        return {
          items: [{ id: 'ex1', classroomId: 'cls1', title: 'Đề kiểm tra 1', durationMinutes: 45, shuffleQuestions: true, publishResults: false, status: 'published' }],
          totalCount: 22,
          page: 1,
          pageSize: 20,
        }
      }
      return []
    })

    render(<TeacherAssignmentsPage />)

    await screen.findByText('Bài tập trang 1')
    expect(contentMocks.contentRequest).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/assignments?page=1&pageSize=20&status=non-archived'),
      expect.anything(),
    )
    expect(contentMocks.contentRequest).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/teacher/workspace/exams?page=1&pageSize=20'),
      expect.anything(),
    )

    fireEvent.click(screen.getByRole('button', { name: /Trang sau/i }))
    await screen.findByText('Bài tập trang 2')

    fireEvent.change(screen.getByLabelText('Lọc theo khóa học'), { target: { value: 'course-1' } })
    await waitFor(() => {
      expect(contentMocks.contentRequest).toHaveBeenCalledWith(
        expect.stringContaining('page=1&pageSize=20&status=non-archived&courseId=course-1'),
        expect.anything(),
      )
      expect(contentMocks.contentRequest).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/teacher/workspace/exams?page=1&pageSize=20&courseId=course-1'),
        expect.anything(),
      )
    })
  })

  it('Teacher assignment form focuses, traps keyboard navigation, closes on Escape, and restores its opener', async () => {
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/teacher/courses') return { items: [{ id: 'course-1', title: 'Toán 12A1', status: 'approved' }] }
      if (url === '/api/v1/teacher/workspace/assessment-sources') return []
      if (url.startsWith('/api/v1/assignments')) return { items: [], totalCount: 0, page: 1, pageSize: 20 }
      if (url.startsWith('/api/v1/teacher/workspace/exams')) return { items: [], totalCount: 0, page: 1, pageSize: 20 }
      return []
    })
    render(<TeacherAssignmentsPage />)
    const opener = await screen.findByRole('button', { name: 'Bài tập mới' })
    opener.focus()
    fireEvent.click(opener)
    const dialog = await screen.findByRole('dialog', { name: 'Giao bài tập' })
    const focusables = [...dialog.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])')]
    await waitFor(() => expect(document.activeElement).toBe(focusables[0]))
    focusables.at(-1)?.focus()
    fireEvent.keyDown(window, { key: 'Tab' })
    expect(document.activeElement).toBe(focusables[0])
    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(opener)
  })

  it('Teacher assignment form uses required controls and shows validation inside the dialog', async () => {
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/teacher/courses') return { items: [{ id: 'course-1', title: 'Toán 12A1', status: 'approved' }] }
      if (url === '/api/v1/teacher/workspace/assessment-sources') return []
      if (url.startsWith('/api/v1/assignments')) return { items: [], totalCount: 0, page: 1, pageSize: 20 }
      if (url.startsWith('/api/v1/teacher/workspace/exams')) return { items: [], totalCount: 0, page: 1, pageSize: 20 }
      return []
    })
    render(<TeacherAssignmentsPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Bài tập mới' }))
    const dialog = await screen.findByRole('dialog', { name: 'Giao bài tập' })
    const form = dialog.querySelector('form')
    expect(form).toBeTruthy()
    const title = screen.getByRole('textbox', { name: /Tiêu đề/ })
    expect(title).toHaveProperty('required', true)
    expect(dialog.querySelector<HTMLInputElement>('#teacher-assignment-deadline')).toHaveProperty('required', true)
    fireEvent.change(title, { target: { value: 'Bài tập chương 1' } })
    fireEvent.submit(form!)
    expect((await screen.findByRole('alert')).textContent).toContain('Chọn thời hạn nộp hợp lệ')
    expect(dialog.textContent).toContain('Chọn thời hạn nộp hợp lệ')
  })

  it('TeacherAssignmentsPage renders identified, localized Course exam scores on a ten-point scale', async () => {
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/teacher/courses') return { items: [{ id: 'course-1', title: 'Toán 12', status: 'approved' }] }
      if (url === '/api/v1/teacher/workspace/assessment-sources') return []
      if (url.startsWith('/api/v1/assignments')) return { items: [], totalCount: 0, page: 1, pageSize: 20 }
      if (url.startsWith('/api/v1/teacher/workspace/exams?')) return { items: [{ id: 'exam-1', courseId: 'course-1', title: 'Kiểm tra chương 1', durationMinutes: 45, status: 'published', publishResults: false }], totalCount: 1, page: 1, pageSize: 20 }
      if (url === '/api/v1/teacher/workspace/exams/exam-1/results') return [{ id: 'result-1', studentName: 'Nguyễn An', completionStatus: 'completed', scoreOutOfTen: 8.5, completedAt: '2026-12-13T10:00:00Z' }]
      return []
    })
    render(<TeacherAssignmentsPage />)
    fireEvent.click(await screen.findByRole('tab', { name: /Đề kiểm tra/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Kết quả' }))
    expect(await screen.findByText('Nguyễn An')).toBeTruthy()
    expect(screen.getByText('Hoàn thành')).toBeTruthy()
    expect(screen.getByText('8,5')).toBeTruthy()
    expect(screen.queryByText('student-1')).toBeNull()
  })

  it('TeacherAssignmentsPage keeps result-load errors separate from the empty state and retries the result request', async () => {
    let fail = true
    contentMocks.contentRequest.mockImplementation(async (url: string) => {
      if (url === '/api/v1/teacher/courses') return { items: [{ id: 'course-1', title: 'Toán 12', status: 'approved' }] }
      if (url === '/api/v1/teacher/workspace/assessment-sources') return []
      if (url.startsWith('/api/v1/assignments')) return { items: [], totalCount: 0, page: 1, pageSize: 20 }
      if (url.startsWith('/api/v1/teacher/workspace/exams?')) return { items: [{ id: 'exam-1', courseId: 'course-1', title: 'Kiểm tra chương 1', durationMinutes: 45, status: 'published', publishResults: false }], totalCount: 1, page: 1, pageSize: 20 }
      if (url === '/api/v1/teacher/workspace/exams/exam-1/results') {
        if (fail) throw new Error('Mạng tạm thời không khả dụng')
        return [{ id: 'result-1', studentName: 'Nguyễn An', completionStatus: 'completed', scoreOutOfTen: 8.5, completedAt: '2026-12-13T10:00:00Z' }]
      }
      return []
    })
    render(<TeacherAssignmentsPage />)
    fireEvent.click(await screen.findByRole('tab', { name: /Đề kiểm tra/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Kết quả' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Mạng tạm thời không khả dụng')
    expect(screen.queryByText('Chưa có lượt làm bài.')).toBeNull()
    fail = false
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(await screen.findByText('Nguyễn An')).toBeTruthy()
  })

  it('Student Assignments uses getAssignmentsPaged and renders pagination controls when totalCount > 20', async () => {
    studentApiMocks.getAssignmentsPaged.mockImplementation(async ({ page }: { page: number; pageSize: number }) => ({
      items: [
        {
          id: `st-asg-${page}`,
          classroomId: 'cls1',
          classroomName: '12A1',
          createdByTeacherName: 'Thầy A',
          title: `Bài tập HS ${page}`,
          dueDate: '2026-12-30T10:00:00Z',
          maxScore: 10,
          status: 'active',
          mySubmission: page === 1 ? { id: 'sub1', assignmentId: 'st-asg-1', status: 'graded', score: 9.5, feedback: 'Tốt' } : null,
        },
      ],
      totalCount: 25,
      page,
      pageSize: 20,
      totalPages: 2,
    }))

    render(<StudentAssignmentsPage />)

    await screen.findByText('Bài tập HS 1')
    expect(screen.getByText('Đã chấm')).toBeTruthy()
    expect(studentApiMocks.getAssignmentsPaged).toHaveBeenCalledWith({ page: 1, pageSize: 20 }, expect.anything())

    fireEvent.click(screen.getByRole('button', { name: /Trang sau/i }))
    await screen.findByText('Bài tập HS 2')
    expect(studentApiMocks.getAssignmentsPaged).toHaveBeenCalledWith({ page: 2, pageSize: 20 }, expect.anything())
  })
})
