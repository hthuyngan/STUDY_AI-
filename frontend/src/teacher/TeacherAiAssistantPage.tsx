import { useEffect, useState } from 'react'
import { AlertTriangle, Bot, Send, Sparkles } from 'lucide-react'
import { contentRequest, expectObject } from '../content/contentApi'
import MathRenderer from '../content/MathRenderer'
import { teacherStatusLabel } from './teacherStatus'
import type { TeacherView } from './TeacherShell'

interface CourseRef { id: string; title: string; subject: string; grade: string; status: string }
interface AssistantResponse { content: string; requiresTeacherConfirmation: boolean; classroomName: string; courseId?: string | null; courseName?: string | null; studentCount: number; provider: string; status: string; isAiGenerated: boolean }
interface ChatTurn { id: number; prompt: string; response: AssistantResponse }
type AssistantMode = 'lesson_plan' | 'generate_exercises' | 'question_gen' | 'exam_matrix' | 'feedback_draft'
const modes: { id: AssistantMode; label: string }[] = [
  { id: 'lesson_plan', label: 'Soạn kế hoạch bài học' },
  { id: 'generate_exercises', label: 'Gợi ý bài tập' },
  { id: 'question_gen', label: 'Tạo bản nháp câu hỏi' },
  { id: 'exam_matrix', label: 'Lập ma trận đề' },
  { id: 'feedback_draft', label: 'Soạn nhận xét' },
]

export default function TeacherAiAssistantPage({ onNavigate }: { onNavigate: (view: TeacherView) => void }) {
  const [courses, setCourses] = useState<CourseRef[]>([])
  const [courseId, setCourseId] = useState('')
  const [mode, setMode] = useState<AssistantMode>('lesson_plan')
  const [prompt, setPrompt] = useState('')
  const [turns, setTurns] = useState<ChatTurn[]>([])
  const [pending, setPending] = useState(false)
  const [loadingCourses, setLoadingCourses] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const load = async () => {
      setLoadingCourses(true)
      setError(null)
      try {
        const response = expectObject(await contentRequest<unknown>('/api/v1/teacher/courses', { signal: controller.signal }), 'khóa học') as { items?: CourseRef[] }
        const list = Array.isArray(response.items) ? response.items.filter(course => course.status === 'approved') : []
        setCourses(list)
        setCourseId(current => current || list[0]?.id || '')
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setError(err instanceof Error ? err.message : 'Không tải được danh sách khóa học.')
      } finally {
        if (!controller.signal.aborted) setLoadingCourses(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [])

  const askAi = async () => {
    const requestText = prompt.trim()
    if (!courseId || !requestText || pending) return
    setPending(true)
    setError(null)
    try {
      const result = expectObject(await contentRequest<unknown>('/api/v1/teacher/workspace/ai-assistant', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseId, mode, prompt: requestText }),
      }), 'trợ lý AI') as unknown as AssistantResponse
      if (typeof result.content !== 'string' || !result.content.trim()) throw new Error('Trợ lý AI trả về nội dung rỗng. Vui lòng thử lại với yêu cầu cụ thể hơn.')
      setTurns(current => [...current, { id: Date.now(), prompt: requestText, response: result }])
      setPrompt('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Trợ lý AI hiện chưa sẵn sàng.')
    } finally {
      setPending(false)
    }
  }

  const selectedCourse = courses.find(item => item.id === courseId)
  return <div className="teacher-page teacher-ai-assistant">
    <header className="cm-header"><div><h1>Trợ lý AI</h1><p>Hỗ trợ chuẩn bị hoạt động dạy học theo lớp bạn phụ trách.</p></div></header>
    {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div><strong>Yêu cầu chưa hoàn tất</strong><div>{error}</div></div></div>}
    {!loadingCourses && courses.length === 0 && <div className="cm-alert teacher-ai-no-class" role="status"><div><strong>Chưa có khóa học được duyệt</strong><p>Trợ lý giảng dạy chỉ sử dụng ngữ cảnh từ khóa học đã được duyệt.</p><button type="button" className="cm-btn cm-btn-sm" onClick={() => onNavigate('courses')}>Mở quản lý khóa học</button></div></div>}
    <div className="teacher-ai-layout">
      <section className="cm-card teacher-ai-chat"><div className="cm-card-title"><span><Bot size={16} /> Trợ lý giảng dạy</span><span className="teacher-ai-context">{selectedCourse?.title || 'Chưa chọn khóa học'}</span></div>
        {turns.length === 0 ? <div className="teacher-ai-empty"><span className="teacher-ai-empty-icon"><Sparkles size={20} /></span><h2>Bạn muốn chuẩn bị nội dung gì?</h2><p>Yêu cầu được gửi tới tích hợp AI thật. Hãy rà soát nội dung trước khi sử dụng.</p></div> : <div className="teacher-chat-log" aria-live="polite">{turns.map(turn => <div className="teacher-chat-turn-group" key={turn.id}><article className="teacher-chat-turn question"><strong>Bạn</strong>{turn.prompt}</article><article className="teacher-chat-turn answer"><strong><Bot size={14} /> {turn.response.isAiGenerated ? 'Phản hồi AI' : 'Bản nháp, chưa được tạo bởi AI'} <span className="cm-badge">{teacherStatusLabel(turn.response.status)}</span></strong><MathRenderer content={turn.response.content} /><small className="teacher-muted">{turn.response.provider} · {turn.response.courseName || turn.response.classroomName} · {turn.response.studentCount} học sinh</small>{turn.response.requiresTeacherConfirmation && <p className="teacher-ai-confirmation">Nội dung cần giáo viên kiểm tra trước khi dùng.</p>}</article></div>)}</div>}
        <div className="teacher-ai-composer"><div className="teacher-ai-context-controls"><div className="cm-form-group"><label htmlFor="teacher-ai-course">Khóa học / ngữ cảnh</label><select id="teacher-ai-course" className="cm-select" value={courseId} disabled={loadingCourses || pending || courses.length === 0} onChange={event => setCourseId(event.target.value)}><option value="">Chọn khóa học đã duyệt</option>{courses.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></div><div className="cm-form-group"><label htmlFor="teacher-ai-mode">Hỗ trợ</label><select id="teacher-ai-mode" className="cm-select" value={mode} disabled={pending} onChange={event => setMode(event.target.value as AssistantMode)}>{modes.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></div></div><label className="sr-only" htmlFor="teacher-ai-prompt">Yêu cầu gửi Trợ lý AI</label><textarea id="teacher-ai-prompt" className="cm-textarea" rows={3} maxLength={4000} value={prompt} disabled={!courseId || pending} onChange={event => setPrompt(event.target.value)} placeholder="Mô tả mục tiêu, chủ đề hoặc điều bạn muốn chuẩn bị…" onKeyDown={event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) void askAi() }} /><div className="teacher-ai-composer-footer"><small>Ctrl + Enter để gửi · Hãy tránh nhập thông tin định danh học sinh.</small><button type="button" className="cm-btn cm-btn-primary" disabled={!courseId || !prompt.trim() || pending} onClick={() => void askAi()}><Send size={15} />{pending ? 'Đang tạo…' : 'Gửi yêu cầu'}</button></div></div>
      </section>
      <aside className="cm-card teacher-ai-guidance"><h2 className="cm-card-title">Gợi ý sử dụng</h2><ul><li>Nêu rõ mục tiêu và thời lượng của hoạt động.</li><li>Chỉ chọn lớp bạn đang được phân công.</li><li>Kiểm tra độ chính xác và tính phù hợp trước khi dùng.</li></ul><p>Trợ lý chỉ đề xuất nội dung. Giáo viên quyết định nội dung được giao hoặc công bố.</p></aside>
    </div>
  </div>
}
