import { useEffect, useRef, useState } from 'react'
import {
  BookCheck,
  Bot,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  FileQuestion,
  FolderTree,
  GraduationCap,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  ShieldCheck,
  UploadCloud,
  UserRound,
  X,
  type LucideIcon,
} from 'lucide-react'
import type { AuthUser } from '../auth'
import ContentOverviewPage from './ContentOverviewPage'
import ContentCurriculumPage from './ContentCurriculumPage'
import ContentLessonsPage from './ContentLessonsPage'
import ContentQuestionsPage from './ContentQuestionsPage'
import ContentAssessmentsPage from './ContentAssessmentsPage'
import ContentImportReviewPage from './ContentImportReviewPage'
import ContentKnowledgePage from './ContentKnowledgePage'
import ContentSupportPage from './ContentSupportPage'
import AdminCoursesManagement from '../AdminCoursesManagement'
import ContentTeachersPage from './ContentTeachersPage'
import './content.css'

export type ContentView =
  | 'overview'
  | 'learning-materials'
  | 'curriculum'
  | 'lessons'
  | 'questions'
  | 'assessments'
  | 'import-review'
  | 'courses'
  | 'teachers'
  | 'knowledge-sources'
  | 'support'

export const CONTENT_VIEW_LABELS: Record<ContentView, string> = {
  overview: 'Tổng quan',
  'learning-materials': 'Quản lý học liệu',
  curriculum: 'Quản lý học liệu',
  lessons: 'Quản lý học liệu',
  questions: 'Ngân hàng câu hỏi',
  assessments: 'Đề kiểm tra',
  'import-review': 'Import & Kiểm duyệt',
  courses: 'Kiểm duyệt khóa học',
  teachers: 'Đội ngũ giáo viên',
  'knowledge-sources': 'Nguồn tri thức AI',
  support: 'Hỗ trợ',
}

const NAV_GROUPS: { label: string; items: { view: ContentView; label: string; icon: LucideIcon }[] }[] = [
  {
    label: 'TỔNG QUAN',
    items: [
      { view: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
      { view: 'learning-materials', label: 'Quản lý học liệu', icon: FolderTree },
    ],
  },
  {
    label: 'HỌC LIỆU & ĐÁNH GIÁ',
    items: [
      { view: 'questions', label: 'Ngân hàng câu hỏi', icon: FileQuestion },
      { view: 'assessments', label: 'Đề kiểm tra', icon: ClipboardCheck },
    ],
  },
  {
    label: 'VẬN HÀNH NỘI DUNG',
    items: [
      { view: 'courses', label: 'Kiểm duyệt khóa học', icon: BookCheck },
      { view: 'teachers', label: 'Đội ngũ giáo viên', icon: UserRound },
      { view: 'import-review', label: 'Import & Kiểm duyệt', icon: UploadCloud },
      { view: 'knowledge-sources', label: 'Nguồn tri thức AI', icon: Bot },
      { view: 'support', label: 'Hỗ trợ', icon: LifeBuoy },
    ],
  },
]

function parseContentRoute(role?: string): ContentView {
  const path = location.pathname.replace(/^\/content\/?/, '').split('/')[0]
  if (path === 'curriculum' || path === 'lessons') return 'learning-materials'
  if (path && path in CONTENT_VIEW_LABELS) {
    const view = path as ContentView
    return role !== 'content' && (view === 'courses' || view === 'teachers') ? 'overview' : view
  }
  const view = new URLSearchParams(location.search).get('view')
  if (view && view in CONTENT_VIEW_LABELS) {
    const parsed = view as ContentView
    return role !== 'content' && (parsed === 'courses' || parsed === 'teachers') ? 'overview' : parsed
  }
  return 'overview'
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
  }, [user.role])
  const roleLabel = user.role === 'admin' ? 'Quản trị viên' : 'Quản trị nội dung'
  return (
    <div
      className="account-control"
      ref={element}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          setOpen(false)
          element.current?.querySelector('button')?.focus()
        }
      }}
    >
      <button
        className="account-trigger"
        aria-expanded={open}
        aria-controls="content-account-menu"
        aria-label="Tài khoản quản trị nội dung"
        onClick={() => setOpen(v => !v)}
      >
        <ShieldCheck size={16} strokeWidth={1.8} aria-hidden="true" />
        <span className="account-name">{user.displayName || roleLabel}</span>
        <ChevronDown size={14} strokeWidth={1.8} aria-hidden="true" />
      </button>
      {open && (
        <div className="account-menu" id="content-account-menu">
          <p>
            {user.email}
            <small>{roleLabel}</small>
          </p>
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              await onLogout()
              setBusy(false)
            }}
          >
            <LogOut size={16} strokeWidth={1.8} aria-hidden="true" />
            {busy ? 'Đang đăng xuất…' : 'Đăng xuất'}
          </button>
        </div>
      )}
    </div>
  )
}

export default function ContentShell({ user, onLogout }: { user: AuthUser; onLogout: () => Promise<void> }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeView, setActiveView] = useState<ContentView>(() => parseContentRoute(user.role))
  const [materialsSection, setMaterialsSection] = useState<'lessons' | 'curriculum'>(() => location.pathname.endsWith('/curriculum') ? 'curriculum' : 'lessons')
  const [subBreadcrumb, setSubBreadcrumb] = useState<string | null>(null)

  const navigate = (view: ContentView, sub?: string | null) => {
    if (view === 'curriculum' || view === 'lessons') {
      setMaterialsSection(view)
      view = 'learning-materials'
    }
    setActiveView(view)
    setSubBreadcrumb(sub ?? null)
    const nextUrl = `/content/${view}`
    if (location.pathname !== nextUrl) window.history.pushState({}, '', nextUrl)
    setMenuOpen(false)
  }

  useEffect(() => {
    const onPop = () => {
      setActiveView(parseContentRoute(user.role))
      setSubBreadcrumb(null)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [user.role])

  return (
    <div className="app-shell content-shell">
      {menuOpen && <button className="sidebar-backdrop" aria-label="Đóng điều hướng" onClick={() => setMenuOpen(false)} />}
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`} aria-label="Điều hướng quản trị nội dung">
        <a className="brand" href="/content/overview">
          <span className="brand-mark">
            <GraduationCap size={20} strokeWidth={1.8} aria-hidden="true" />
          </span>
          <span>AI TUTOR<small>Không gian nội dung</small></span>
        </a>
        <button className="mobile-close icon-button" aria-label="Đóng menu" onClick={() => setMenuOpen(false)}>
          <X size={18} />
        </button>
        <div className="sidebar-content content-sidebar-content">
          <div className="workspace">
            <span className="workspace-icon"><ShieldCheck size={18} /></span>
            <div>Quản trị nội dung<small>AI Tutor · Toán 12</small></div>
          </div>
          <nav>
            {NAV_GROUPS.map(group => (
              <div key={group.label}>
                <p className="nav-label">{group.label}</p>
                {group.items.filter(item => user.role === 'content' || (item.view !== 'courses' && item.view !== 'teachers')).map(item => {
                  const Icon = item.icon
                  const active = activeView === item.view
                  return <button key={item.view} type="button" className={`nav-item ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined} onClick={() => navigate(item.view)}><Icon size={18} strokeWidth={1.8} aria-hidden="true" /><span>{item.label}</span>{active && <span className="active-dot" />}</button>
                })}
              </div>
            ))}
          </nav>
        </div>
        <div className="sidebar-footer content-sidebar-footer">
          <div className="footer-rule" />
          <span className="footer-brand">AI TUTOR <span>/</span> CONTENT</span>
          <p>Không gian vận hành học tập</p>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button className="mobile-menu icon-button" aria-label="Mở menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(value => !value)}>
              <Menu size={18} />
            </button>
            <span>Không gian nội dung</span>
            <ChevronRight size={14} aria-hidden="true" />
            <strong>{CONTENT_VIEW_LABELS[activeView]}</strong>
            {subBreadcrumb && <><ChevronRight size={14} aria-hidden="true" /><span>{subBreadcrumb}</span></>}
          </div>
          <AccountMenu user={user} onLogout={onLogout} />
        </header>

        <main id="main" className="content-workspace">
          {activeView === 'overview' && <ContentOverviewPage onNavigate={v => navigate(v)} />}
          {activeView === 'learning-materials' && (
            <>
              <div className="cm-tabs" role="tablist" aria-label="Khu vực quản lý học liệu">
                <button type="button" role="tab" aria-selected={materialsSection === 'lessons'} className={`cm-tab ${materialsSection === 'lessons' ? 'active' : ''}`} onClick={() => setMaterialsSection('lessons')}>Chương, bài học & tài liệu</button>
                <button type="button" role="tab" aria-selected={materialsSection === 'curriculum'} className={`cm-tab ${materialsSection === 'curriculum' ? 'active' : ''}`} onClick={() => setMaterialsSection('curriculum')}>Cấu trúc học liệu</button>
              </div>
              {materialsSection === 'lessons'
                ? <ContentLessonsPage />
                : <ContentCurriculumPage canManageCatalog={user.role === 'admin' || user.role === 'content' || user.role === 'content_admin'} canPublish={user.role === 'admin' || user.role === 'content' || user.role === 'content_admin'} />}
            </>
          )}
          {activeView === 'questions' && <ContentQuestionsPage />}
          {activeView === 'assessments' && <ContentAssessmentsPage />}
          {activeView === 'import-review' && (
            <ContentImportReviewPage
              canReview={user.role === 'admin' || user.role === 'content' || user.role === 'content_admin'}
              canPublishQuestions={user.role === 'content' || user.role === 'content_admin'}
              canPublish={user.role === 'admin' || user.role === 'content' || user.role === 'content_admin'}
            />
          )}
          {activeView === 'courses' && <AdminCoursesManagement />}
          {activeView === 'teachers' && <ContentTeachersPage />}
          {activeView === 'knowledge-sources' && <ContentKnowledgePage />}
          {activeView === 'support' && <ContentSupportPage userEmail={user.email ?? ''} />}
        </main>
      </div>
    </div>
  )
}
