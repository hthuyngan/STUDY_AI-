import { useState } from 'react'
import { BarChart3, ClipboardCheck, FileText } from 'lucide-react'
import TeacherAssignmentsPage from './TeacherAssignmentsPage'
import TeacherGradingPage from './TeacherGradingPage'
import TeacherExamResultsPage from './TeacherExamResultsPage'

type WorkspaceTab = 'assignments' | 'submissions' | 'results'
const tabs: { id: WorkspaceTab; label: string; icon: typeof FileText }[] = [
  { id: 'assignments', label: 'Bài đã giao', icon: FileText },
  { id: 'submissions', label: 'Bài nộp', icon: ClipboardCheck },
  { id: 'results', label: 'Kết quả', icon: BarChart3 },
]

export default function TeacherAssessmentWorkspace({
  initialCourseId,
  onCreateItem,
  onEditItem,
}: {
  initialCourseId?: string
  onCreateItem?: (kind: 'assignment' | 'exam', courseId?: string) => void
  onEditItem?: (kind: 'assignment' | 'exam', id: string) => void
} = {}) {
  const [tab, setTab] = useState<WorkspaceTab>(() => {
    const legacy = location.pathname.replace(/^\/teacher\/?/, '').split('/')[0]
    const queryTab = new URLSearchParams(location.search).get('tab')
    if (queryTab === 'submissions' || queryTab === 'results' || queryTab === 'assignments') return queryTab
    return legacy === 'grading' ? 'submissions' : 'assignments'
  })
  return <section className="teacher-page teacher-assessment-workspace">
    <header className="cm-header"><div><h1>Bài tập và kiểm tra</h1><p>Giao bài, theo dõi bài nộp và xem kết quả trong cùng một không gian.</p></div></header>
    <div className="cm-tabs teacher-assessment-tabs" role="tablist" aria-label="Không gian bài tập và đánh giá">
      {tabs.map(item => <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} className={`cm-tab ${tab === item.id ? 'active' : ''}`} onClick={() => setTab(item.id)}><item.icon size={16} aria-hidden="true" />{item.label}</button>)}
    </div>
    <div role="tabpanel" aria-label={tabs.find(item => item.id === tab)?.label}>
      {tab === 'assignments' && <TeacherAssignmentsPage initialCourseId={initialCourseId} onCreateItem={onCreateItem} onEditItem={onEditItem} />}
      {tab === 'submissions' && <TeacherGradingPage initialTab="submissions" showTabs={false} />}
      {tab === 'results' && <><TeacherGradingPage initialTab="grades" showTabs={false} /><TeacherExamResultsPage /></>}
    </div>
  </section>
}
