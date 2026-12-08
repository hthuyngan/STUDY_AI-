import { useState } from 'react'
import { ClipboardCheck, FileText, LibraryBig } from 'lucide-react'
import TeacherAssignmentsPage from './TeacherAssignmentsPage'
import TeacherGradingPage from './TeacherGradingPage'
import TeacherQuestionBankPage from './TeacherQuestionBankPage'

type WorkspaceTab = 'assignments' | 'submissions' | 'questions'
const tabs: { id: WorkspaceTab; label: string; icon: typeof FileText }[] = [
  { id: 'assignments', label: 'Bài tập & kiểm tra', icon: FileText },
  { id: 'submissions', label: 'Bài nộp & chấm điểm', icon: ClipboardCheck },
  { id: 'questions', label: 'Ngân hàng câu hỏi', icon: LibraryBig },
]

export default function TeacherAssessmentWorkspace() {
  const [tab, setTab] = useState<WorkspaceTab>(() => {
    const legacy = location.pathname.replace(/^\/teacher\/?/, '').split('/')[0]
    const queryTab = new URLSearchParams(location.search).get('tab')
    if (queryTab === 'submissions' || queryTab === 'questions' || queryTab === 'assignments') return queryTab
    return legacy === 'grading' ? 'submissions' : legacy === 'question-bank' ? 'questions' : 'assignments'
  })
  return <section className="teacher-page teacher-assessment-workspace">
    <header className="cm-header"><div><h1>Bài tập, kiểm tra và chấm điểm</h1><p>Tạo hoạt động, theo dõi bài nộp và chấm kết quả trong cùng một không gian.</p></div></header>
    <div className="cm-tabs teacher-assessment-tabs" role="tablist" aria-label="Không gian bài tập và đánh giá">
      {tabs.map(item => <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} className={`cm-tab ${tab === item.id ? 'active' : ''}`} onClick={() => setTab(item.id)}><item.icon size={16} aria-hidden="true" />{item.label}</button>)}
    </div>
    <div role="tabpanel" aria-label={tabs.find(item => item.id === tab)?.label}>
      {tab === 'assignments' && <TeacherAssignmentsPage />}
      {tab === 'submissions' && <TeacherGradingPage />}
      {tab === 'questions' && <TeacherQuestionBankPage />}
    </div>
  </section>
}
