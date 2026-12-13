import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Clock3, FileText, RefreshCw, Target } from 'lucide-react'
import { createBlueprintExam, getCourseExams, startCourseExam, type CourseExam, createPublishedAssessmentSession, getExamBlueprints, getPracticeAttempts, getPublishedAssessments, getCourse, type ExamBlueprint, type PublishedAssessment, type PracticeAttempt } from './studentApi'
import { EmptyState, ErrorState, PageHeader, fmtDate, errorText, useResource, useSubjects } from './studentShared'
import type { StudentView } from './StudentShell'
import { scoreOutOfTen } from './scoreFormat'

export default function StudentExamWorkspace({ navigate, resume, initialExamId, initialCourseId }: { navigate: (view: StudentView, tab?: string, query?: Record<string, string>) => void; resume: (id: string) => void; initialExamId?: string; initialCourseId?: string }) {
  const subjects = useSubjects()
  const subjectId = subjects.state.kind === 'ready' ? subjects.state.data[0]?.id : null
  const blueprints = useResource<ExamBlueprint[]>(signal => subjectId ? getExamBlueprints(subjectId, signal) : Promise.resolve([]), [subjectId])
  const assessments = useResource<PublishedAssessment[]>(signal => subjectId ? getPublishedAssessments(subjectId, signal) : Promise.resolve([]), [subjectId])
  const courseExams = useResource<CourseExam[]>(signal => getCourseExams(signal))
  const attempts = useResource<PracticeAttempt[]>(signal => getPracticeAttempts(signal))
  const course = useResource(signal => subjectId ? getCourse(subjectId, signal) : Promise.resolve(null), [subjectId])
  const [chapterId, setChapterId] = useState('')
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const focusedExamButton = useRef<HTMLButtonElement | null>(null)
  useEffect(() => {
    if (initialExamId && courseExams.state.kind === 'ready' && courseExams.state.data.some(exam => exam.id === initialExamId && (!initialCourseId || exam.courseId === initialCourseId)))
      focusedExamButton.current?.focus()
  }, [initialExamId, initialCourseId, courseExams.state])
  const chapters = course.state.kind === 'ready' ? course.state.data?.chapters ?? [] : []
  const start = async (id: string, run: () => Promise<{ sessionId: string }>) => {
    if (busyId) return
    setBusyId(id); setError('')
    try {
      const session = await run()
      resume(session.sessionId)
      window.localStorage.setItem('student-active-session', session.sessionId)
      navigate('practice', undefined, { sessionId: session.sessionId })
    } catch (e) { setError(errorText(e)) }
    finally { setBusyId('') }
  }
  const resumable = attempts.state.kind === 'ready' ? attempts.state.data.filter(a => a.id.startsWith('sess_') && a.completionStatus.toLowerCase() !== 'completed' && a.assessmentId !== 'asmt_practice') : []

  return <div className="student-page">
    <PageHeader title="Bài đánh giá và thi thử" description="Làm đề đã xuất bản hoặc tạo đề theo cấu trúc từ ngân hàng câu hỏi hiện có." action={<button className="cm-btn" onClick={() => { blueprints.reload(); assessments.reload(); attempts.reload() }}><RefreshCw size={15} /> Làm mới</button>} />
    {error && <div className="student-inline-error" role="alert">{error}</div>}
    <section className="student-surface"><h2>Kiểm tra trong khóa học</h2>
      {courseExams.state.kind === 'loading' && <p>Đang tải đề kiểm tra…</p>}
      {courseExams.state.kind === 'error' && <ErrorState message={courseExams.state.message} retry={courseExams.reload} />}
      {courseExams.state.kind === 'ready' && !courseExams.state.data.length && <p>Chưa có đề kiểm tra nào trong các khóa học bạn đã đăng ký.</p>}
      {courseExams.state.kind === 'ready' && courseExams.state.data.map(exam => { const selectedFromCourse = exam.id === initialExamId && (!initialCourseId || exam.courseId === initialCourseId); return <article className={`student-ticket-row student-exam-row${selectedFromCourse ? ' is-selected' : ''}`} key={exam.id}>
        <strong>{exam.title}</strong><small>{exam.courseTitle} · {exam.durationMinutes} phút · Mở {fmtDate(exam.openAt)} · Hạn {fmtDate(exam.closeAt)}</small>
        <button ref={selectedFromCourse ? focusedExamButton : undefined} className="cm-btn cm-btn-primary cm-btn-sm" disabled={!exam.isOpen || !!busyId} onClick={() => void start(exam.id, () => startCourseExam(exam.id))}>
          {busyId === exam.id ? 'Đang bắt đầu…' : exam.isOpen ? 'Bắt đầu hoặc tiếp tục' : 'Chưa mở hoặc đã hết hạn'}</button>
      </article>})}
    </section>
    <section className="student-surface student-exam-resume"><div className="student-section-head"><div><span className="student-section-icon"><Clock3 size={17} /></span><div><h2>Phiên thi đang làm</h2><p>Thời hạn được giữ nguyên khi bạn quay lại</p></div></div></div>
      {attempts.state.kind === 'loading' && <p className="student-muted">Đang tải phiên…</p>}{attempts.state.kind === 'error' && <ErrorState message={attempts.state.message} retry={attempts.reload} />}
      {attempts.state.kind === 'ready' && !resumable.length && <p className="student-muted">Không có phiên thi nào đang làm.</p>}
      {resumable.map(attempt => { const suspend = attempt.suspendData ?? {}; return <article className="student-ticket-row student-exam-row" key={attempt.id}><strong>{String(suspend.title ?? (attempt.assessmentId === 'asmt_exam' ? 'Đề thi thử Toán 12' : 'Bài đánh giá'))}</strong><span>{Object.keys(attempt.responses ?? {}).length} câu đã trả lời</span><small>Bắt đầu {fmtDate(attempt.startedAt)}</small><button className="cm-btn cm-btn-sm" onClick={() => { resume(attempt.id); window.localStorage.setItem('student-active-session', attempt.id); navigate('practice', undefined, { sessionId: attempt.id }) }}>Tiếp tục bài thi <ArrowRight size={14} /></button></article> })}
    </section>
    <section className="student-surface student-blueprints"><div className="student-section-head"><div><span className="student-section-icon"><Target size={17} /></span><div><h2>Đề thi thử theo cấu trúc</h2><p>Blueprint mô tả định dạng đề; đề được sinh không phải đề thi chính thức</p></div></div></div>
      {blueprints.state.kind === 'loading' && <p className="student-muted">Đang kiểm tra ngân hàng câu hỏi…</p>}{blueprints.state.kind === 'error' && <ErrorState message={blueprints.state.message} retry={blueprints.reload} />}
      {blueprints.state.kind === 'ready' && blueprints.state.data.map((item: ExamBlueprint) => <article className="student-blueprint" key={item.blueprintId}><div><strong>{item.title}</strong><span>{blueprintStatus(item.verificationStatus)}</span></div><p>{item.description}</p><small>{item.totalQuestions} câu · {item.durationMinutes} phút · thang {item.maxScore} · {item.availableQuestions} câu hiện phù hợp</small><ul>{item.sections.map(section => <li key={section.sectionIndex}>{section.title} · {section.questionCount} câu · {section.scoringRuleDescription}</li>)}</ul>
        {item.blueprintId === 'chapter_mastery_revision' && <label className="student-field">Chương<select value={chapterId} onChange={event => setChapterId(event.target.value)}><option value="">Chọn chương</option>{chapters.map(chapter => <option key={chapter.id} value={chapter.id}>{chapter.title}</option>)}</select></label>}
        <p className={item.isAvailable ? 'student-muted' : 'student-inline-error'}>{item.availabilityReason}</p>
        <button className="cm-btn cm-btn-primary cm-btn-sm" disabled={!item.isAvailable || busyId === item.blueprintId || (item.blueprintId === 'chapter_mastery_revision' && !chapterId)} onClick={() => void start(item.blueprintId, () => createBlueprintExam(item.blueprintId, item.blueprintId === 'chapter_mastery_revision' ? chapterId : undefined))}>{busyId === item.blueprintId ? 'Đang tạo đề…' : 'Tạo đề và bắt đầu'} <ArrowRight size={14} /></button>
      </article>)}
    </section>
    <section className="student-surface"><div className="student-section-head"><div><span className="student-section-icon"><FileText size={17} /></span><div><h2>Bài đánh giá đã xuất bản</h2><p>Danh sách chỉ gồm đề thuộc chương trình Toán 12 đã phát hành</p></div></div></div>
      {assessments.state.kind === 'loading' && <p className="student-muted">Đang tải bài đánh giá…</p>}{assessments.state.kind === 'error' && <ErrorState message={assessments.state.message} retry={assessments.reload} />}
      {assessments.state.kind === 'ready' && !assessments.state.data.length && <EmptyState icon={FileText} title="Chưa có bài đánh giá được xuất bản" description="Khi Content phát hành bài đánh giá cho chương trình của bạn, đề sẽ xuất hiện tại đây." />}
      {assessments.state.kind === 'ready' && assessments.state.data.map((assessment: PublishedAssessment) => <article className="student-ticket-row student-exam-row" key={assessment.id}><strong>{assessment.title}</strong><span>{assessment.chapterTitle || assessment.lessonTitle}</span><small>{assessment.questionCount} câu · {assessment.durationMinutes} phút · yêu cầu đạt {assessment.passingScore}%</small>{!assessment.isAvailable && <small role="status">{assessment.availabilityReason}</small>}<button className="cm-btn cm-btn-primary cm-btn-sm" disabled={!assessment.isAvailable || busyId === assessment.id} onClick={() => void start(assessment.id, () => createPublishedAssessmentSession(assessment.id))}>{busyId === assessment.id ? 'Đang bắt đầu…' : assessment.isAvailable ? 'Bắt đầu bài đánh giá' : 'Tạm thời chưa khả dụng'} {assessment.isAvailable && <ArrowRight size={14} />}</button></article>)}
    </section>
    <section className="student-surface"><div className="student-section-head"><div><span className="student-section-icon"><FileText size={17} /></span><div><h2>Lịch sử kết quả</h2><p>Các lượt đã nộp được lưu trong hồ sơ của bạn</p></div></div></div>
      {attempts.state.kind === 'ready' && !attempts.state.data.some(item => item.completionStatus.toLowerCase() === 'completed') && <p className="student-muted">Chưa có kết quả đã hoàn thành.</p>}
      {attempts.state.kind === 'ready' && attempts.state.data.filter(item => item.completionStatus.toLowerCase() === 'completed').slice(0, 10).map(item => { const examId = typeof item.suspendData?.teacherExamId === 'string' ? item.suspendData.teacherExamId : null; const isCourseExam = Boolean(examId); const resultPublished = !isCourseExam || (courseExams.state.kind === 'ready' && courseExams.state.data.some(exam => exam.id === examId && exam.publishResults)); const score = item.scoreScaled == null || !resultPublished ? null : scoreOutOfTen(item.scoreScaled, item.id.startsWith('sess_') ? 'ten' : item.scoreScaled <= 1 ? 'fraction' : 'ten'); return <article className="student-ticket-row student-exam-row" key={`history-${item.id}`}><strong>{String(item.suspendData?.title ?? (item.assessmentId === 'asmt_exam' ? 'Đề thi thử Toán 12' : 'Bài đánh giá'))}</strong><span>{score == null ? (isCourseExam && !resultPublished ? 'Kết quả chưa công bố' : 'Chưa có điểm') : `Điểm ${score}`}</span><small>Hoàn thành {fmtDate(item.completedAt ?? item.startedAt)}</small>{item.id.startsWith('sess_') && resultPublished && <button className="cm-btn cm-btn-sm" onClick={() => { resume(item.id); navigate('practice', undefined, { sessionId: item.id }) }}>Xem bài làm <ArrowRight size={14} /></button>}</article>})}
    </section>
  </div>
}

function blueprintStatus(status: string) { return ({ verified_official: 'Cấu trúc chính thức được xác minh', verified_legacy: 'Cấu trúc đề cũ', unverified_practice: 'Cấu trúc luyện tập' } as Record<string, string>)[status.toLowerCase()] ?? 'Chưa xác minh' }
