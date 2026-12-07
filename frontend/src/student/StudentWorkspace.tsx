import { useEffect, useRef, useState } from 'react'
import type { AuthUser } from '../auth'
import type { StudentView } from './StudentShell'
import { StudentOverviewPage } from './StudentOverviewPage'
import { StudentLearnPage } from './StudentLearnPage'
import { StudentPracticePage } from './StudentPracticePage'
import { StudentLearningProgressPage } from './StudentLearningProgressPage'
import { StudentAiTutorPage } from './StudentAiTutorPage'
import { Assignments, Classrooms, Mistakes, Notes, Support } from './StudentSelfServicePages'
import StudentSubscriptionPage from './StudentSubscriptionPage'
import StudentWalletPage from './StudentWalletPage'
import StudentExamWorkspace from './StudentExamWorkspace'
import { StudentProfilePage, StudentSettingsPage } from './StudentAccountPages'
import StudentCoursesPage from './StudentCoursesPage'

export default function StudentWorkspace({ view, user, navigate, routeKey }: { view: StudentView; user: AuthUser; navigate: (view: StudentView) => void; routeKey: string }) {
  const [lessonId, setLessonId] = useState<string | null>(() => new URLSearchParams(window.location.search).get('lessonId'))
  const [practiceSessionId, setPracticeSessionId] = useState<string | null>(() => window.localStorage.getItem('student-active-session'))
  const [practiceMode, setPracticeMode] = useState('practice')
  const [practiceLessonId, setPracticeLessonId] = useState<string | null>(null)
  const [practiceSkillId, setPracticeSkillId] = useState<string | null>(null)
  const [practiceCount, setPracticeCount] = useState(10)
  const [aiConversationId, setAiConversationId] = useState<string | null>(() => { const match = window.location.pathname.match(/^\/student\/ai-tutor\/([^/]+)/); try { return match ? decodeURIComponent(match[1]) : null } catch { return null } })
  const [aiContextTopic, setAiContextTopic] = useState<string | null>(null)
  const previousRoute = useRef({ view, routeKey })
  useEffect(() => {
    const previous = previousRoute.current
    const currentSearch = routeKey.split('?')[1] ?? ''
    const previousSearch = previous.routeKey.split('?')[1] ?? ''
    if (view === 'learn') {
      const id = new URLSearchParams(currentSearch).get('lessonId')
      if (id) setLessonId(id)
      else if (previous.view === 'overview' || new URLSearchParams(previousSearch).has('lessonId')) setLessonId(null)
    } else if (view === 'overview') {
      if (previous.view !== 'overview') setLessonId(null)
    } else setLessonId(null)
    if (view === 'ai-tutor') { const match = routeKey.split('?')[0].match(/^\/student\/ai-tutor\/([^/]+)/); if (match) { try { setAiConversationId(decodeURIComponent(match[1])) } catch { setAiConversationId(null) } }; const params = new URLSearchParams(currentSearch); setAiContextTopic(params.get('topic') || (params.get('lesson') ? `Bài học #${params.get('lesson')}` : null)) }
    previousRoute.current = { view, routeKey }
  }, [routeKey, view])

  if (view === 'overview') {
    if (lessonId) return <StudentLearnPage navigate={navigate} lessonId={lessonId} setLessonId={setLessonId} />
    return <StudentOverviewPage user={user} navigate={navigate} openLesson={setLessonId} openPractice={() => navigate('practice')} openPath={() => navigate('path')} onAi={() => navigate('ai-tutor')} />
  }
  if (view === 'learn') return <StudentLearnPage navigate={navigate} lessonId={lessonId} setLessonId={setLessonId} />
  if (view === 'courses') return <StudentCoursesPage />
  if (view === 'practice') return <StudentPracticePage initialSessionId={practiceSessionId} setSessionId={setPracticeSessionId} initialMode={practiceMode} initialLessonId={practiceLessonId} initialSkillId={practiceSkillId} initialCount={practiceCount} />
  if (view === 'path' || view === 'progress') return <StudentLearningProgressPage view={view} navigate={navigate} openLesson={setLessonId} setPracticeMode={setPracticeMode} setPracticeTarget={(id, skill, count) => { setPracticeLessonId(id); setPracticeSkillId(skill); setPracticeCount(count) }} />
  if (view === 'ai-tutor') return <StudentAiTutorPage user={user} activeId={aiConversationId} setActiveId={setAiConversationId} contextTopic={aiContextTopic} />
  if (view === 'classrooms') return <Classrooms />
  if (view === 'review') return <Mistakes navigate={navigate} />
  if (view === 'notes') return <Notes />
  if (view === 'profile') return <StudentProfilePage user={user} navigate={navigate} />
  if (view === 'subscription') return <StudentSubscriptionPage />
  if (view === 'wallet') return <StudentWalletPage />
  if (view === 'settings') return <StudentSettingsPage navigate={navigate} />
  if (view === 'assessments') return <StudentExamWorkspace navigate={navigate} resume={setPracticeSessionId} />
  if (view === 'assignments') return <Assignments />
  return <Support user={user} />
}
