import { useCallback } from 'react'
import { BookOpen, RefreshCw } from 'lucide-react'
import { contentRequest } from '../content/contentApi'
import { EmptyState, ErrorState, PageHeader, useResource } from './studentShared'

type Course = { id: string; title: string; description?: string | null; subject?: string | null; grade?: string | null; priceVnd?: number | null; publishedAt?: string | null }

export default function StudentCoursesPage() {
  const load = useCallback(async (signal: AbortSignal) => {
    const result = await contentRequest<unknown>('/api/v1/student/courses', { signal })
    if (Array.isArray(result)) return result as Course[]
    if (result && typeof result === 'object' && Array.isArray((result as { items?: unknown }).items)) return (result as { items: Course[] }).items
    throw new Error('Phản hồi danh sách khóa học không hợp lệ.')
  }, [])
  const courses = useResource(load)
  return <div className="student-page">
    <PageHeader title="Khóa học" description="Các khóa học giáo viên đã xuất bản và khả dụng cho học sinh." action={<button type="button" className="cm-btn" onClick={courses.reload} disabled={courses.state.kind === 'loading'}><RefreshCw size={15} /> Làm mới</button>} />
    {courses.state.kind === 'loading' && <div className="student-surface student-loading" role="status">Đang tải khóa học…</div>}
    {courses.state.kind === 'error' && <ErrorState message={courses.state.message} retry={courses.reload} />}
    {courses.state.kind === 'ready' && courses.state.data.length === 0 && <section className="student-surface"><EmptyState icon={BookOpen} title="Chưa có khóa học được xuất bản" description="Khóa học sẽ hiển thị khi có nội dung được phát hành cho học sinh." /></section>}
    {courses.state.kind === 'ready' && courses.state.data.length > 0 && <div className="student-published-course-list">{courses.state.data.map(course => <article className="student-surface student-published-course" key={course.id}><span className="student-section-icon"><BookOpen size={18} /></span><div><h2>{course.title}</h2><p>{[course.subject, course.grade ? `Lớp ${course.grade}` : null].filter(Boolean).join(' · ') || 'Khóa học đã xuất bản'}</p>{course.description && <p className="student-published-course-description">{course.description}</p>}</div></article>)}</div>}
  </div>
}
