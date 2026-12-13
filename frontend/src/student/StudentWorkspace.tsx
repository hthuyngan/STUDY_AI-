import { useEffect, useRef, useState } from 'react'
import type { AuthUser } from '../auth'
import type { StudentView } from './StudentShell'
import { StudentOverviewPage } from './StudentOverviewPage'
import { StudentLearnPage } from './StudentLearnPage'
import { StudentPracticePage } from './StudentPracticePage'
import { StudentLearningProgressPage } from './StudentLearningProgressPage'
import { StudentAiTutorPage } from './StudentAiTutorPage'
import { Assignments, Mistakes, Support } from './StudentSelfServicePages'
import StudentSubscriptionPage from './StudentSubscriptionPage'
import StudentWalletPage from './StudentWalletPage'
import StudentExamWorkspace from './StudentExamWorkspace'
import { StudentProfilePage, StudentSettingsPage } from './StudentAccountPages'
import StudentCoursesPage from './StudentCoursesPage'

type WorkspaceTab = { id: string; label: string }

function WorkspaceTabs({ label, tabs, selected, onChange }: { label: string; tabs: WorkspaceTab[]; selected: string; onChange: (id: string) => void }) {
  return <div className="cm-tabs student-workspace-tabs" role="tablist" aria-label={label}>
    {tabs.map(tab => <button key={tab.id} type="button" role="tab" aria-selected={selected === tab.id} className={`cm-tab ${selected === tab.id ? 'active' : ''}`} onClick={() => onChange(tab.id)}>{tab.label}</button>)}
  </div>
}

export default function StudentWorkspace({ view, tab, onTabChange, user, navigate, routeKey }: { view: StudentView; tab?: string; onTabChange: (tab: string) => void; user: AuthUser; navigate: (view: StudentView, tab?: string, query?: Record<string, string>) => void; routeKey: string }) {
  const [lessonId, setLessonId] = useState<string | null>(() => new URLSearchParams(window.location.search).get('lessonId'))
  const [practiceSessionId, setPracticeSessionId] = useState<string | null>(() => new URLSearchParams(window.location.search).get('sessionId') || window.localStorage.getItem('student-active-session'))
  const [practiceMode, setPracticeMode] = useState('practice')
  const [practiceLessonId, setPracticeLessonId] = useState<string | null>(null)
  const [practiceSkillId, setPracticeSkillId] = useState<string | null>(null)
  const [practiceCount, setPracticeCount] = useState(10)
  const [aiConversationId, setAiConversationId] = useState<string | null>(null)
  const [aiContextTopic, setAiContextTopic] = useState<string | null>(null)
  const previousRoute = useRef({ view, routeKey })

  useEffect(() => {
    const previous = previousRoute.current
    const currentSearch = routeKey.split('?')[1] ?? ''
    const previousSearch = previous.routeKey.split('?')[1] ?? ''
    const params = new URLSearchParams(currentSearch)
    if (view === 'learn') {
      const id = params.get('lessonId')
      if (id) setLessonId(id)
      else if (previous.view !== 'learn' || new URLSearchParams(previousSearch).has('lessonId')) setLessonId(null)
    } else if (view === 'overview' && previous.view !== 'overview') setLessonId(null)
    else setLessonId(null)

    if (view === 'practice') {
      const sessionId = params.get('sessionId')
      if (sessionId) setPracticeSessionId(sessionId)
    }
    if (view === 'ai-tutor') {
      const match = routeKey.split('?')[0].match(/^\/student\/ai-tutor\/([^/]+)/) ?? routeKey.split('?')[0].match(/^\/ai-tutor\/([^/]+)/)
      if (match) { try { setAiConversationId(decodeURIComponent(match[1])) } catch { setAiConversationId(null) } }
      setAiContextTopic(params.get('topic') || (params.get('lesson') ? `Bài học #${params.get('lesson')}` : null))
    }
    previousRoute.current = { view, routeKey }
  }, [routeKey, view])

  const openLesson = (id: string) => { setLessonId(id); navigate('learn', undefined, { lessonId: id }) }
  const defaultTab = view === 'practice' ? 'practice' : view === 'assignments' ? 'assignments' : view === 'path' ? 'path' : view === 'subscription' ? 'plans' : view === 'profile' ? 'profile' : ''

  if (view === 'overview') {
    if (lessonId) return <StudentLearnPage navigate={navigate} lessonId={lessonId} setLessonId={setLessonId} />
    return <StudentOverviewPage user={user} navigate={navigate} openLesson={openLesson} openPractice={() => navigate('practice')} openPath={() => navigate('path')} onAi={() => navigate('ai-tutor')} />
  }
  if (view === 'learn') return <StudentLearnPage navigate={navigate} lessonId={lessonId} setLessonId={id => { setLessonId(id); navigate('learn', undefined, { lessonId: id ?? '' }) }} />
  if (view === 'courses') return <StudentCoursesPage initialTab={tab === 'mine' ? 'mine' : 'discover'} openAssignment={id => navigate('assignments', 'assignments', { assignmentId: id })} openExams={(examId, courseId) => navigate('assignments', 'assessments', { examId, courseId })} />
  if (view === 'practice') {
    const selected = tab ?? defaultTab
    return <div className="student-page"><WorkspaceTabs label="Luyện tập" tabs={[{ id: 'practice', label: 'Luyện tập' }, { id: 'review', label: 'Ôn lỗi sai' }]} selected={selected} onChange={onTabChange} />{selected === 'review' ? <Mistakes navigate={navigate} /> : <StudentPracticePage initialSessionId={practiceSessionId} setSessionId={id => { setPracticeSessionId(id); if (id) navigate('practice', undefined, { sessionId: id }); else navigate('practice', undefined, { sessionId: '' }) }} initialMode={practiceMode} initialLessonId={practiceLessonId} initialSkillId={practiceSkillId} initialCount={practiceCount} />}</div>
  }
  if (view === 'assignments') {
    const selected = tab ?? defaultTab
    const search = new URLSearchParams(routeKey.split('?')[1] ?? '')
    return <div className="student-page"><WorkspaceTabs label="Bài tập và kiểm tra" tabs={[{ id: 'assignments', label: 'Bài tập được giao' }, { id: 'assessments', label: 'Đề kiểm tra và tự luyện' }]} selected={selected} onChange={onTabChange} />{selected === 'assessments' ? search.get('sessionId') ? <StudentPracticePage initialSessionId={practiceSessionId} setSessionId={id => { setPracticeSessionId(id); if (id) navigate('practice', undefined, { sessionId: id }); else navigate('practice', undefined, { sessionId: '' }) }} initialMode="exam" /> : <StudentExamWorkspace navigate={navigate} resume={setPracticeSessionId} initialExamId={search.get('examId') ?? undefined} initialCourseId={search.get('courseId') ?? undefined} /> : <Assignments initialAssignmentId={search.get('assignmentId')} />}</div>
  }
  if (view === 'path') {
    const selected = tab ?? defaultTab
    return <div className="student-page"><WorkspaceTabs label="Lộ trình và kết quả" tabs={[{ id: 'path', label: 'Lộ trình' }, { id: 'results', label: 'Kết quả' }]} selected={selected} onChange={onTabChange} /><StudentLearningProgressPage view={selected === 'results' ? 'progress' : 'path'} navigate={navigate} openLesson={openLesson} setPracticeMode={setPracticeMode} setPracticeTarget={(id, skill, count) => { setPracticeLessonId(id); setPracticeSkillId(skill); setPracticeCount(count) }} /></div>
  }
  if (view === 'ai-tutor') return <StudentAiTutorPage user={user} activeId={aiConversationId} setActiveId={setAiConversationId} contextTopic={aiContextTopic} />
  if (view === 'profile') {
    const selected = tab ?? defaultTab
    return <div className="student-page"><WorkspaceTabs label="Tài khoản" tabs={[{ id: 'profile', label: 'Hồ sơ' }, { id: 'settings', label: 'Bảo mật và cài đặt' }]} selected={selected} onChange={onTabChange} />{selected === 'settings' ? <StudentSettingsPage navigate={navigate} /> : <StudentProfilePage user={user} navigate={navigate} />}</div>
  }
  if (view === 'subscription') {
    const selected = tab ?? defaultTab
    return <div className="student-page"><WorkspaceTabs label="Gói học tập và ví" tabs={[{ id: 'plans', label: 'Gói học tập' }, { id: 'wallet', label: 'Ví' }]} selected={selected} onChange={onTabChange} />{selected === 'wallet' ? <StudentWalletPage /> : <StudentSubscriptionPage openWallet={() => onTabChange('wallet')} />}</div>
  }
  return <Support user={user} />
}
