import { authenticatedFetch } from '../auth'
import { ApiError } from '../api'

export interface Subject { id: string; name: string; code: string; grade: string; description: string; chapterCount: number; lessonCount: number }
export interface LessonSummary { id: string; title: string; slug: string; orderIndex: number; status: string; topicId?: string | null; topicTitle?: string | null; hasVideo: boolean }
export interface Topic { id: string; title: string; description: string; orderIndex: number; lessons: LessonSummary[] }
export interface Chapter { id: string; title: string; description: string; orderIndex: number; status: string; topics: Topic[]; lessons: LessonSummary[] }
export interface Course extends Subject { chapters: Chapter[] }
export interface ContentBlock { id: string; blockType: string; payload: unknown; orderIndex: number }
export interface Lesson { id: string; chapterId: string; chapterTitle: string; topicId?: string | null; topicTitle?: string | null; subjectId: string; subjectName: string; title: string; introduction: string; learningObjectives: unknown[]; definitions: unknown[]; formulas: unknown[]; examples: unknown[]; importantNotes: unknown[]; summaryPoints: unknown[]; objectives: string[]; videos: { id: string; title: string; sourceUrl: string; embedUrl?: string | null; youtubeVideoId?: string | null; embedAllowed: boolean; durationSeconds: number }[]; resources: { id: string; title: string; resourceType: string; sourceUrl: string; embedUrl?: string | null; description?: string | null }[]; contentBlocks: ContentBlock[] }
export interface PracticeQuestion { id: string; prompt: string; options: string[]; imageUrl?: string | null; difficulty: string; type: string; topic?: string | null }
export interface PracticeSession { sessionId: string; subjectId: string; chapterId?: string | null; lessonId?: string | null; mode: string; questionCount: number; timeLimitMinutes?: number | null; startedAt: string; expiresAt?: string | null; status: string; questions: PracticeQuestion[]; savedAnswers: Record<string, string> }
export interface PracticeAttempt { id: string; assessmentId: string; subjectId: string; completionStatus: string; startedAt: string; lastActivityAt: string; completedAt?: string | null; scoreScaled?: number | null; scoreRaw?: number | null; scoreMax: number; suspendData?: Record<string, unknown> | null; responses: Record<string, unknown> }
export interface PracticeResult { resultId: string; sessionId: string; mode: string; totalQuestions: number; correctCount: number; incorrectCount: number; unansweredCount: number; scoreRaw: number; scoreScaled: number; passed: boolean; timeSpentSeconds: number; completedAt: string; questions: { questionId: string; prompt: string; options: string[]; studentAnswer: string; correctAnswer: string; isCorrect: boolean; explanation?: string | null }[] }
export interface Stats { completedLessons: number; totalQuestionsPracticed: number; totalCorrectAnswers: number; accuracyRate: number; streakDays: number; totalMistakes: number; dueReviewsCount: number; totalStudyMinutes: number; recentAttempts: { attemptId: string; scoreScaled: number; totalQuestions: number; correctCount: number; completedAt: string }[] }
export interface DifficultyBreakdown { levelKey: string; levelName: string; totalQuestions: number; correctCount: number; accuracyPercent: number }
export interface MasteryTopic { topicId: string; topicName: string; attemptCount: number; correctCount: number; masteryScore: number; status: string; statusLabel: string; recommendedLessonIds: string[] }
export interface Mastery { userId: string; subjectId: string; subjectName: string; overallMasteryScore: number; overallStatus: string; overallStatusLabel: string; totalQuestionsAttempted: number; totalCorrect: number; totalIncorrect: number; overallAccuracyPercent: number; totalTimeSpentSeconds: number; totalSessionsCompleted: number; lessonsCompletedCount: number; totalLessonsCount: number; curriculumProgressPercent: number; difficultyBreakdown: Record<string, DifficultyBreakdown>; topicMasteries: MasteryTopic[]; weakTopics: MasteryTopic[]; masteredTopics: MasteryTopic[]; recentSessions: { sessionId: string; mode: string; scoreScaled: number; totalQuestions: number; correctCount: number; completedAt?: string | null; timeSpentSeconds: number }[]; scoringExplanation: string }
export interface LearningPath { id: string; subjectId: string; currentStage: string; stageDescription: string; shortTermGoals: string[]; steps: { stepNumber: number; title: string; objective: string; actionType: string; targetRoute: string; lessonId?: string | null; skillId?: string | null; priority: string; isCompleted: boolean }[] }
export interface AiConversation { id: string; title: string; subject?: string | null; lessonId?: string | null; lessonTitle?: string | null; assistanceMode: string; updatedAt: string; messageCount: number }
export interface AiMessage { id: string; conversationId: string; role: string; content: string; suggestedActionsJson?: string | null; createdAt: string }
export interface AiConversationDetail extends AiConversation { messages: AiMessage[] }
export interface AiStatus { provider: string; displayName: string; isReady: boolean; model?: string | null }
export interface Classroom { id: string; name: string; code?: string | null; teacherName?: string | null; enrolledAt: string; announcements: { id: string; title: string; body: string; isPinned: boolean; createdAt: string }[]; materials: { id: string; title: string; fileName: string; storagePathOrUrl: string }[] }
export interface Note { id: string; lessonId: string; subjectId: string; lessonTitle: string; subjectName: string; sectionId?: string | null; sectionTitle?: string | null; content: string; createdAt: string; updatedAt: string }
export interface Mistake { responseId: string; questionId: string; prompt: string; studentAnswer?: string | null; correctAnswer?: string | null; explanation?: string | null; chapterTitle?: string | null; wrongCount: number; isResolved: boolean; lastAttemptAt: string }
export interface ExamBlueprint { blueprintId: string; title: string; subjectId: string; subjectName: string; version: string; applicableYear: number; verificationStatus: string; examType: string; durationMinutes: number; totalQuestions: number; maxScore: number; description: string; sections: { sectionIndex: number; title: string; questionType: string; questionCount: number; subQuestionCount: number; maxSectionScore: number; scoringRuleDescription: string }[] }
export interface SupportTicket { id: string; ticketCode: string; subject: string; category: string; priority: string; status: string; messageCount: number; createdAt: string; updatedAt: string; messages: { id: string; senderName: string; senderRole: string; body: string; createdAt: string }[] }
export interface Assignment { id: string; classroomId: string; classroomName?: string | null; subject?: string | null; title: string; description?: string | null; instructions?: string | null; dueDate: string; maxScore: number; status: string; createdByTeacherName?: string | null; mySubmission?: { id: string; content: string; submittedAt: string; status: string; score?: number | null; feedback?: string | null; gradedAt?: string | null } | null }

async function request<T>(path: string, signal: AbortSignal, init?: RequestInit): Promise<T> {
  let response: Response
  try { response = await authenticatedFetch(`/api/v1/${path}`, signal, init) }
  catch (error) { if (signal.aborted) throw error; throw new ApiError(0, error instanceof Error ? error.message : 'Không thể kết nối đến máy chủ.') }
  if (!response.ok) {
    const body = await response.json().catch(() => null) as Record<string, unknown> | null
    const message = body && (typeof body.detail === 'string' ? body.detail : typeof body.message === 'string' ? body.message : typeof body.title === 'string' ? body.title : '')
    throw new ApiError(response.status, message || (response.status === 403 ? 'Tài khoản không có quyền truy cập dữ liệu này.' : 'Máy chủ chưa xử lý được yêu cầu.'))
  }
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => { throw new ApiError(502, 'Phản hồi API không hợp lệ.') })
  return data as T
}
const query = (values: Record<string, string | number | undefined>) => { const params = new URLSearchParams(); Object.entries(values).forEach(([k, v]) => { if (v !== undefined && v !== '') params.set(k, String(v)) }); return params.toString() }
export const studentGet = <T,>(path: string, signal: AbortSignal) => request<T>(path, signal)
export const getSubjects = (signal: AbortSignal) => request<Subject[]>('curriculum/subjects?grade=12', signal)
export const getCourse = (id: string, signal: AbortSignal) => request<Course>(`curriculum/subjects/${encodeURIComponent(id)}`, signal)
export const getLesson = (id: string, signal: AbortSignal) => request<Lesson>(`curriculum/lessons/${encodeURIComponent(id)}`, signal)
export const getLessonQuestions = (id: string, signal: AbortSignal) => request<{ id: string; prompt: string; options: string[]; type: string; difficulty: string; orderIndex: number }[]>(`curriculum/lessons/${encodeURIComponent(id)}/questions`, signal)
export const checkLessonAnswer = (lessonId: string, questionId: string, selectedOption: string) => request<{ questionId: string; isCorrect: boolean; correctAnswer: string; explanation?: string; scoreEarned: number; feedback: string }>(`curriculum/lessons/${encodeURIComponent(lessonId)}/questions/${encodeURIComponent(questionId)}/check`, AbortSignal.timeout(15000), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ selectedOption }) })
export const getDashboardStats = (signal: AbortSignal) => request<Stats>('practice/dashboard-stats', signal)
export const getMastery = (subjectId: string, signal: AbortSignal) => request<Mastery>(`ai/knowledge-profile?${query({ subjectId })}`, signal)
export const getLearningPath = (subjectId: string, signal: AbortSignal) => request<LearningPath>(`ai/learning-path?${query({ subjectId })}`, signal)
export const getAiStatus = (signal: AbortSignal) => request<AiStatus>('ai/status', signal)
export const getConversations = (signal: AbortSignal) => request<AiConversation[]>('ai/conversations', signal)
export const getConversation = (id: string, signal: AbortSignal) => request<AiConversationDetail>(`ai/conversations/${encodeURIComponent(id)}`, signal)
export const createConversation = (title: string, lessonId?: string | null) => request<AiConversationDetail>('ai/conversations', AbortSignal.timeout(15000), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subject: 'Toán 12', title, lessonId, assistanceMode: 'explain' }) })
export const deleteConversation = (id: string) => request<void>(`ai/conversations/${encodeURIComponent(id)}`, AbortSignal.timeout(15000), { method: 'DELETE' })
export const sendAiMessage = (id: string, message: string, lessonId?: string | null, signal?: AbortSignal) => request<{ userMessage: AiMessage; assistantMessage: AiMessage; suggestedActions: string[]; provider: string; isConfigured: boolean }>(`ai/conversations/${encodeURIComponent(id)}/messages`, signal ? AbortSignal.any([signal, AbortSignal.timeout(60000)]) : AbortSignal.timeout(60000), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message, lessonId, assistanceMode: 'explain' }) })
export const getClassrooms = (signal: AbortSignal) => request<Classroom[]>('learner/workspace/classrooms', signal)
export const getAssignments = (signal: AbortSignal) => request<Assignment[]>('assignments', signal)
export const getAssignment = (id: string, signal: AbortSignal) => request<Assignment>(`assignments/${encodeURIComponent(id)}`, signal)
export const submitAssignment = (id: string, content: string) => request<unknown>(`assignments/${encodeURIComponent(id)}/submissions`, AbortSignal.timeout(20000), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content }) })
export const joinClassroom = (code: string) => request<Classroom>('learner/workspace/classrooms/join', AbortSignal.timeout(15000), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) })
export const getNotes = (signal: AbortSignal) => request<Note[]>('me/notes', signal)
export const saveNote = (body: Partial<Note> & { lessonId: string; content: string }) => request<Note>('me/notes', AbortSignal.timeout(15000), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
export const getMistakes = (signal: AbortSignal) => request<Mistake[]>('learner/workspace/mistakes', signal)
export const resolveMistake = (id: string) => request<void>(`learner/workspace/mistakes/${encodeURIComponent(id)}/resolve`, AbortSignal.timeout(15000), { method: 'PATCH' })
export const getMyTickets = (params: { page: number; pageSize: number }, signal: AbortSignal) => request<{ items: unknown[]; page: number; pageSize: number; total: number }>(`support/tickets?${query(params)}`, signal)
export const getMyTicket = (id: string, signal: AbortSignal) => request<SupportTicket>(`support/tickets/${encodeURIComponent(id)}`, signal)
export const replyToMyTicket = (id: string, message: string) => request<SupportTicket>(`support/tickets/${encodeURIComponent(id)}/messages`, AbortSignal.timeout(15000), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body: message }) })
export const createTicket = (body: { subject: string; message: string; category?: string }) => request<unknown>('support/tickets', AbortSignal.timeout(15000), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subject: body.subject, message: body.message, category: body.category ?? 'OTHER' }) })
export const createPracticeSession = (body: { subjectId: string; chapterId?: string | null; lessonId?: string | null; topicId?: string; skillId?: string; difficulty?: string; questionType?: string; questionCount: number; mode: string; timeLimitMinutes?: number }) => request<PracticeSession>('practice/sessions', AbortSignal.timeout(20000), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
export const savePracticeAnswer = (sessionId: string, questionId: string, answer: string, timeSpentMs: number) => request<{ success: boolean }>(`practice/sessions/${encodeURIComponent(sessionId)}/answer`, AbortSignal.timeout(15000), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ questionId, answer, timeSpentMs }) })
export const submitPractice = (sessionId: string, answers: Record<string, string>, sessionTimeMs: number) => request<PracticeResult>(`practice/sessions/${encodeURIComponent(sessionId)}/submit`, AbortSignal.timeout(30000), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ answers, sessionTimeMs }) })
export const getPracticeSession = (id: string, signal: AbortSignal) => request<PracticeSession>(`practice/sessions/${encodeURIComponent(id)}`, signal)
export const getPracticeResult = (id: string, signal: AbortSignal) => request<PracticeResult>(`practice/sessions/${encodeURIComponent(id)}/result`, signal)
export const getPracticeQuestionCount = (filters: { subjectId: string; chapterId?: string; lessonId?: string; topicId?: string; difficulty?: string; questionType?: string; skillId?: string }, signal: AbortSignal) => request<{ count: number; availableQuestions: number }>(`practice/question-count?${query(filters)}`, signal)
export const getPracticeAttempts = (signal: AbortSignal) => request<PracticeAttempt[]>('me/assessment-attempts', signal)
export const getAssessmentAttempt = (id: string, signal: AbortSignal) => request<PracticeAttempt>(`me/assessment-attempts/${encodeURIComponent(id)}`, signal)
export const getBlueprints = (subjectId: string, signal: AbortSignal) => request<ExamBlueprint[]>(`ai/exam-prep/blueprints?${query({ subjectId })}`, signal)
