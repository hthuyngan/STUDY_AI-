import { useEffect, useRef, useState } from 'react'
import {
  BarChart3, BookOpen, Bot, CalendarDays, ChevronDown, ChevronRight, ClipboardCheck,
  FolderOpen, GraduationCap, LayoutDashboard, LifeBuoy, LogOut, Menu, School,
  ShieldCheck, UserRound, Wallet, X, type LucideIcon,
} from 'lucide-react'
import type { AuthUser } from '../auth'
import TeacherOverviewPage from './TeacherOverviewPage'
import TeacherSchedulePage from './TeacherSchedulePage'
import TeacherAssessmentWorkspace from './TeacherAssessmentWorkspace'
import TeacherExamEditorPage from './TeacherExamEditorPage'
import TeacherLectureEditorPage from './TeacherLectureEditorPage'
import TeacherMaterialsPage from './TeacherMaterialsPage'
import TeacherAnalyticsPage from './TeacherAnalyticsPage'
import TeacherAiAssistantPage from './TeacherAiAssistantPage'
import TeacherSupportPage from './TeacherSupportPage'
import TeacherProfilePage from './TeacherProfilePage'
import TeacherCoursesPage from './TeacherCoursesPage'
import TeacherCourseDetailPage, { type CourseDetailTab } from './TeacherCourseDetailPage'
import StudentWalletPage from '../student/StudentWalletPage'
import '../student/student.css'
import '../content/content.css'
import './teacher.css'

export type TeacherView =
  | 'overview' | 'schedule' | 'courses' | 'wallet' | 'assignments' | 'materials'
  | 'grading' | 'analytics' | 'ai-assistant' | 'support' | 'question-bank' | 'profile' | 'assessment'

export const TEACHER_VIEW_LABELS: Record<TeacherView, string> = {
  overview: 'Tổng quan',
  schedule: 'Lịch giảng dạy',
  courses: 'Khóa học của tôi',
  wallet: 'Ví của tôi',
  assessment: 'Bài tập và kiểm tra',
  assignments: 'Bài tập và kiểm tra',
  materials: 'Học liệu',
  grading: 'Bài tập và kiểm tra',
  analytics: 'Phân tích học tập',
  'ai-assistant': 'Trợ lý AI',
  support: 'Hỗ trợ',
  'question-bank': 'Bài tập và kiểm tra',
  profile: 'Hồ sơ tài khoản',
}

const NAV_GROUPS: { label: string; items: { view: TeacherView; label: string; icon: LucideIcon }[] }[] = [
  { label: 'GIẢNG DẠY', items: [
    { view: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
    { view: 'schedule', label: 'Lịch giảng dạy', icon: CalendarDays },
    { view: 'courses', label: 'Khóa học của tôi', icon: BookOpen },
    { view: 'wallet', label: 'Ví của tôi', icon: Wallet },
  ] },
  { label: 'HỌC LIỆU & ĐÁNH GIÁ', items: [
    { view: 'materials', label: 'Học liệu', icon: FolderOpen },
    { view: 'assessment', label: 'Bài tập và kiểm tra', icon: ClipboardCheck },
  ] },
  { label: 'PHÂN TÍCH & HỖ TRỢ', items: [
    { view: 'analytics', label: 'Phân tích học tập', icon: BarChart3 },
    { view: 'ai-assistant', label: 'Trợ lý AI', icon: Bot },
    { view: 'support', label: 'Hỗ trợ', icon: LifeBuoy },
    { view: 'profile', label: 'Hồ sơ tài khoản', icon: UserRound },
  ] },
]

function parseTeacherRoute(): TeacherView {
  const path = location.pathname.replace(/^\/teacher\/?/, '').split('/')[0]
  if (path === 'classrooms') return 'courses'
  if (['assignments', 'grading', 'question-bank'].includes(path)) return 'assessment'
  if (path && path in TEACHER_VIEW_LABELS) return path as TeacherView
  const view = new URLSearchParams(location.search).get('view')
  if (view && view in TEACHER_VIEW_LABELS) return view as TeacherView
  return 'overview'
}

function parseCourseDetailRoute(): string | null {
  const parts = location.pathname.replace(/^\/teacher\/?/, '').split('/').filter(Boolean)
  if ((parts[0] === 'courses' || parts[0] === 'classrooms') && parts[1]) {
    try {
      return decodeURIComponent(parts[1])
    } catch {
      return parts[1]
    }
  }
  return null
}

function AccountMenu({ user, onLogout }: { user: AuthUser; onLogout: () => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const element = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const dismiss = (event: MouseEvent) => {
      if (!element.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('click', dismiss)
    return () => document.removeEventListener('click', dismiss)
  }, [])

  return (
    <div className="account-control" ref={element} onKeyDown={event => {
      if (event.key === 'Escape') {
        setOpen(false)
        element.current?.querySelector('button')?.focus()
      }
    }}>
      <button type="button" className="account-trigger" aria-expanded={open} aria-controls="teacher-account-menu" aria-label="Tài khoản giáo viên" onClick={() => setOpen(value => !value)}>
        <ShieldCheck size={16} aria-hidden="true" />
        <span className="account-name">{user.displayName || 'Giáo viên'}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && <div className="account-menu" id="teacher-account-menu">
        <p>{user.email}<small>Giáo viên</small></p>
        <button type="button" disabled={busy} onClick={async () => {
          setBusy(true)
          await onLogout()
          setBusy(false)
        }}><LogOut size={16} aria-hidden="true" />{busy ? 'Đang đăng xuất…' : 'Đăng xuất'}</button>
      </div>}
    </div>
  )
}

type LectureRoute = { mode: 'new'; courseId?: string } | { mode: 'edit'; materialId: string } | null
type AssessmentEditorRoute = { kind: 'exam' | 'assignment'; mode: 'new'; courseId?: string; sourceId?: string } | { kind: 'exam' | 'assignment'; mode: 'edit'; itemId: string } | null

function parseLectureRoute(): LectureRoute {
  const parts = location.pathname.replace(/^\/teacher\/?/, '').split('/').filter(Boolean)
  if (parts[0] === 'materials' && parts[1] === 'new') {
    return { mode: 'new', courseId: new URLSearchParams(location.search).get('courseId') ?? undefined }
  }
  if (parts[0] === 'materials' && parts[1] && parts[2] === 'edit') {
    return { mode: 'edit', materialId: decodeURIComponent(parts[1]) }
  }
  return null
}

function parseAssessmentEditorRoute(): AssessmentEditorRoute {
  const parts = location.pathname.replace(/^\/teacher\/?/, '').split('/').filter(Boolean)
  const qs = new URLSearchParams(location.search)
  if (parts[0] === 'assessment' && parts[1] === 'new') {
    const kind = qs.get('kind') === 'assignment' ? 'assignment' : 'exam'
    return { kind, mode: 'new', courseId: qs.get('courseId') ?? undefined, sourceId: qs.get('sourceId') ?? undefined }
  }
  if (parts[0] === 'assessment' && (parts[1] === 'exam' || parts[1] === 'assignment') && parts[2] && parts[3] === 'edit') {
    return { kind: parts[1], mode: 'edit', itemId: decodeURIComponent(parts[2]) }
  }
  return null
}

export default function TeacherShell({ user, onLogout }: { user: AuthUser; onLogout: () => Promise<void> }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeView, setActiveView] = useState<TeacherView>(parseTeacherRoute)
  const [courseDetailId, setCourseDetailId] = useState<string | null>(parseCourseDetailRoute)
  const [lectureRoute, setLectureRoute] = useState<LectureRoute>(parseLectureRoute)
  const [assessmentEditorRoute, setAssessmentEditorRoute] = useState<AssessmentEditorRoute>(parseAssessmentEditorRoute)
  const [editorDirty, setEditorDirty] = useState(false)

  const confirmLeaveDirty = () => {
    if (!editorDirty) return true
    const ok = window.confirm('Bạn có thay đổi chưa lưu. Rời khỏi trang soạn thảo?')
    if (ok) setEditorDirty(false)
    return ok
  }

  const navigate = (view: TeacherView) => {
    if (!confirmLeaveDirty()) return
    const assessmentTab = view === 'assignments' ? 'assignments' : view === 'grading' ? 'submissions' : view === 'question-bank' ? 'questions' : null
    const normalizedView = assessmentTab ? 'assessment' : view
    setActiveView(normalizedView)
    setCourseDetailId(null)
    setLectureRoute(null)
    setAssessmentEditorRoute(null)
    const nextUrl = assessmentTab ? `/teacher/assessment?tab=${assessmentTab}` : `/teacher/${view}`
    if (`${location.pathname}${location.search}` !== nextUrl) window.history.pushState({}, '', nextUrl)
    setMenuOpen(false)
  }

  const openLectureNew = (courseId?: string) => {
    setActiveView('materials')
    setLectureRoute({ mode: 'new', courseId })
    const q = courseId ? `?courseId=${encodeURIComponent(courseId)}` : ''
    window.history.pushState({}, '', `/teacher/materials/new${q}`)
  }

  const openLectureEdit = (materialId: string) => {
    setActiveView('materials')
    setLectureRoute({ mode: 'edit', materialId })
    window.history.pushState({}, '', `/teacher/materials/${encodeURIComponent(materialId)}/edit`)
  }

  const openAssessmentNew = (kind: 'assignment' | 'exam', courseId?: string) => {
    setActiveView('assessment')
    setAssessmentEditorRoute({ kind, mode: 'new', courseId })
    const qs = new URLSearchParams({ kind })
    if (courseId) qs.set('courseId', courseId)
    window.history.pushState({}, '', `/teacher/assessment/new?${qs.toString()}`)
  }

  const openAssessmentEdit = (kind: 'assignment' | 'exam', itemId: string) => {
    setActiveView('assessment')
    setAssessmentEditorRoute({ kind, mode: 'edit', itemId })
    window.history.pushState({}, '', `/teacher/assessment/${kind}/${encodeURIComponent(itemId)}/edit`)
  }
  const openCourseDetail = (courseId: string, tab?: string) => {
    setActiveView('courses')
    setCourseDetailId(courseId)
    const query = tab && tab !== 'overview' ? `?tab=${encodeURIComponent(tab)}` : ''
    const nextUrl = `/teacher/courses/${encodeURIComponent(courseId)}${query}`
    if (`${location.pathname}${location.search}` !== nextUrl) window.history.pushState({}, '', nextUrl)
    setMenuOpen(false)
  }
  const updateCourseDetailTab = (courseId: string, tab: CourseDetailTab) => {
    const query = tab !== 'overview' ? `?tab=${encodeURIComponent(tab)}` : ''
    const nextUrl = `/teacher/courses/${encodeURIComponent(courseId)}${query}`
    if (`${location.pathname}${location.search}` !== nextUrl) window.history.replaceState({}, '', nextUrl)
  }

  useEffect(() => {
    const onPop = () => {
      setActiveView(parseTeacherRoute())
      setCourseDetailId(parseCourseDetailRoute())
      setLectureRoute(parseLectureRoute())
      setAssessmentEditorRoute(parseAssessmentEditorRoute())
      setEditorDirty(false)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return <div className="app-shell teacher-shell">
    <a className="skip-link" href="#teacher-main">Đến nội dung chính</a>
    {menuOpen && <button type="button" className="sidebar-backdrop" aria-label="Đóng điều hướng" onClick={() => setMenuOpen(false)} />}
    <aside className={`sidebar ${menuOpen ? 'open' : ''}`} aria-label="Điều hướng giáo viên">
      <a className="brand" href="/teacher/overview"><span className="brand-mark"><GraduationCap size={24} aria-hidden="true" /></span><span>AI TUTOR<small>Không gian giảng dạy</small></span></a>
      <button type="button" className="mobile-close icon-button" aria-label="Đóng menu" onClick={() => setMenuOpen(false)}><X size={18} /></button>
      <div className="sidebar-content">
        <div className="workspace"><span className="workspace-icon"><School size={18} aria-hidden="true" /></span><div>Khóa học của tôi<small>Không gian giáo viên</small></div></div>
        <nav aria-label="Các trang giảng dạy">{NAV_GROUPS.map(group => <div key={group.label}>
          <p className="nav-label">{group.label}</p>
          {group.items.map(item => {
            const Icon = item.icon
            const active = activeView === item.view
            return <button key={item.view} type="button" className={`nav-item ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined} onClick={() => navigate(item.view)}>
              <Icon size={18} aria-hidden="true" /><span>{item.label}</span>{active && <span className="active-dot" />}
            </button>
          })}
        </div>)}</nav>
      </div>
      <div className="sidebar-footer"><div className="footer-rule" /><span className="footer-brand">AI TUTOR <span>/</span> TEACHER</span><p>Không gian giảng dạy</p></div>
    </aside>
    <div className="main-shell">
      <header className="topbar">
        <nav className="breadcrumb" aria-label="Đường dẫn"><button type="button" className="mobile-menu icon-button" aria-label="Mở menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(value => !value)}><Menu size={18} /></button><span>Không gian giảng dạy</span><ChevronRight size={14} aria-hidden="true" />{activeView === 'courses' && courseDetailId ? <><button type="button" className="teacher-breadcrumb-link" onClick={() => navigate('courses')}>{TEACHER_VIEW_LABELS.courses}</button><ChevronRight size={14} aria-hidden="true" /><strong>Chi tiết khóa học</strong></> : <strong>{TEACHER_VIEW_LABELS[activeView]}</strong>}</nav>
        <AccountMenu user={user} onLogout={onLogout} />
      </header>
      <main id="teacher-main" className="teacher-main">
        {activeView === 'overview' && <TeacherOverviewPage onNavigate={navigate} />}
        {activeView === 'schedule' && <TeacherSchedulePage />}
        {activeView === 'courses' && (courseDetailId ? (
          <TeacherCourseDetailPage
            courseId={courseDetailId}
            initialTab={new URLSearchParams(location.search).get('tab') ?? undefined}
            onBack={() => navigate('courses')}
            onTabChange={tab => updateCourseDetailTab(courseDetailId, tab)}
            onOpenSubmissions={courseId => {
              setCourseDetailId(null)
              window.history.pushState({}, '', `/teacher/assessment?tab=submissions&courseId=${encodeURIComponent(courseId)}&status=submitted`)
              setActiveView('assessment')
            }}
            onOpenGrades={courseId => {
              setCourseDetailId(null)
              window.history.pushState({}, '', `/teacher/assessment?tab=results&courseId=${encodeURIComponent(courseId)}`)
              setActiveView('assessment')
            }}
          />
        ) : (
          <TeacherCoursesPage
            onOpenCourseDetail={openCourseDetail}
            onOpenAnalytics={courseId => {
              window.history.pushState({}, '', `/teacher/analytics?courseId=${encodeURIComponent(courseId)}`)
              setActiveView('analytics')
            }}
            onOpenMaterials={courseId => {
              window.history.pushState({}, '', `/teacher/materials?courseId=${encodeURIComponent(courseId)}`)
              setActiveView('materials')
            }}
            onOpenAssessments={courseId => {
              window.history.pushState({}, '', `/teacher/assessment?tab=assignments&courseId=${encodeURIComponent(courseId)}`)
              setActiveView('assessment')
            }}
          />
        ))}
        {activeView === 'wallet' && <StudentWalletPage />}
        {activeView === 'assessment' && (assessmentEditorRoute ? (
          <TeacherExamEditorPage
            kind={assessmentEditorRoute.kind}
            itemId={assessmentEditorRoute.mode === 'edit' ? assessmentEditorRoute.itemId : undefined}
            initialCourseId={assessmentEditorRoute.mode === 'new' ? assessmentEditorRoute.courseId : undefined}
            initialSourceId={assessmentEditorRoute.mode === 'new' ? assessmentEditorRoute.sourceId : undefined}
            onBack={() => navigate('assessment')}
            onDirtyChange={setEditorDirty}
          />
        ) : (
          <TeacherAssessmentWorkspace
            initialCourseId={new URLSearchParams(location.search).get('courseId') ?? undefined}
            onCreateItem={openAssessmentNew}
            onEditItem={openAssessmentEdit}
          />
        ))}
        {activeView === 'materials' && (lectureRoute ? (
          <TeacherLectureEditorPage
            materialId={lectureRoute.mode === 'edit' ? lectureRoute.materialId : undefined}
            initialCourseId={lectureRoute.mode === 'new' ? lectureRoute.courseId : undefined}
            onBack={() => navigate('materials')}
            onDirtyChange={setEditorDirty}
          />
        ) : (
          <TeacherMaterialsPage
            initialCourseId={new URLSearchParams(location.search).get('courseId') ?? undefined}
            onCreateLecture={openLectureNew}
            onEditLecture={openLectureEdit}
          />
        ))}
        {activeView === 'analytics' && <TeacherAnalyticsPage initialCourseId={new URLSearchParams(location.search).get('courseId') ?? undefined} onOpenSubmissions={courseId => {
          window.history.pushState({}, '', `/teacher/assessment?tab=submissions&courseId=${encodeURIComponent(courseId)}&status=submitted`)
          setActiveView('assessment')
        }} onOpenGrades={courseId => {
          window.history.pushState({}, '', `/teacher/assessment?tab=results&courseId=${encodeURIComponent(courseId)}`)
          setActiveView('assessment')
        }} />}
        {activeView === 'ai-assistant' && <TeacherAiAssistantPage onNavigate={navigate} />}
        {activeView === 'profile' && <TeacherProfilePage user={user} />}
        {activeView === 'support' && <TeacherSupportPage userEmail={user.email ?? ''} />}
      </main>
    </div>
  </div>
}
