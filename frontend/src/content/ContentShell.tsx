import { useEffect, useRef, useState } from 'react'
import {
  BookOpen,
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
import './content.css'

export type ContentView =
  | 'overview'
  | 'curriculum'
  | 'lessons'
  | 'questions'
  | 'assessments'
  | 'import-review'
  | 'knowledge-sources'
  | 'support'

export const CONTENT_VIEW_LABELS: Record<ContentView, string> = {
  overview: 'Tổng quan',
  curriculum: 'Chương trình học',
  lessons: 'Bài học & Học liệu',
  questions: 'Ngân hàng câu hỏi',
  assessments: 'Đề kiểm tra',
  'import-review': 'Import & Kiểm duyệt',
  'knowledge-sources': 'Nguồn tri thức AI',
  support: 'Hỗ trợ',
}

const NAV_GROUPS: { label: string; items: { view: ContentView; label: string; icon: LucideIcon }[] }[] = [
  {
    label: 'TỔNG QUAN',
    items: [
      { view: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
      { view: 'curriculum', label: 'Chương trình học', icon: FolderTree },
    ],
  },
  {
    label: 'HỌC LIỆU & ĐÁNH GIÁ',
    items: [
      { view: 'lessons', label: 'Bài học & Học liệu', icon: BookOpen },
      { view: 'questions', label: 'Ngân hàng câu hỏi', icon: FileQuestion },
      { view: 'assessments', label: 'Đề kiểm tra', icon: ClipboardCheck },
    ],
  },
  {
    label: 'VẬN HÀNH NỘI DUNG',
    items: [
      { view: 'import-review', label: 'Import & Kiểm duyệt', icon: UploadCloud },
      { view: 'knowledge-sources', label: 'Nguồn tri thức AI', icon: Bot },
      { view: 'support', label: 'Hỗ trợ', icon: LifeBuoy },
    ],
  },
]

function parseContentRoute(): ContentView {
  const path = location.pathname.replace(/^\/content\/?/, '').split('/')[0]
  if (path && path in CONTENT_VIEW_LABELS) return path as ContentView
  const view = new URLSearchParams(location.search).get('view')
  if (view && view in CONTENT_VIEW_LABELS) return view as ContentView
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
  }, [])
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
  const [activeView, setActiveView] = useState<ContentView>(parseContentRoute)
  const [subBreadcrumb, setSubBreadcrumb] = useState<string | null>(null)

  const navigate = (view: ContentView, sub?: string | null) => {
    setActiveView(view)
    setSubBreadcrumb(sub ?? null)
    const nextUrl = `/content/${view}`
    if (location.pathname !== nextUrl) window.history.pushState({}, '', nextUrl)
    setMenuOpen(false)
  }

  useEffect(() => {
    const onPop = () => {
      setActiveView(parseContentRoute())
      setSubBreadcrumb(null)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  return (
    <div className={`admin-shell ${menuOpen ? 'menu-open' : ''}`}>
      <aside className="sidebar" aria-label="Điều hướng quản trị nội dung">
        <div className="sidebar-brand">
          <span className="brand-mark">
            <GraduationCap size={20} strokeWidth={1.8} aria-hidden="true" />
          </span>
          <div>
            <strong>AI TUTOR</strong>
            <small>Quản trị nội dung</small>
          </div>
          <button className="sidebar-close" aria-label="Đóng menu" onClick={() => setMenuOpen(false)}>
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {NAV_GROUPS.map(group => (
            <div className="nav-group" key={group.label}>
              <span className="nav-group-label">{group.label}</span>
              {group.items.map(item => {
                const Icon = item.icon
                const active = activeView === item.view
                return (
                  <button
                    key={item.view}
                    type="button"
                    className={`nav-item ${active ? 'active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => navigate(item.view)}
                  >
                    <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <span>AI Tutor · Không gian nội dung</span>
        </div>
      </aside>

      {menuOpen && <div className="sidebar-backdrop" onClick={() => setMenuOpen(false)} />}

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="menu-toggle" aria-label="Mở menu" onClick={() => setMenuOpen(true)}>
              <Menu size={20} />
            </button>
            <nav className="breadcrumb" aria-label="Đường dẫn">
              <span>Nội dung</span>
              <ChevronRight size={14} aria-hidden="true" />
              <strong>{CONTENT_VIEW_LABELS[activeView]}</strong>
              {subBreadcrumb && (
                <>
                  <ChevronRight size={14} aria-hidden="true" />
                  <span>{subBreadcrumb}</span>
                </>
              )}
            </nav>
          </div>
          <div className="topbar-right">
            <AccountMenu user={user} onLogout={onLogout} />
          </div>
        </header>

        <main className="content-workspace">
          {activeView === 'overview' && <ContentOverviewPage onNavigate={v => navigate(v)} />}
          {activeView === 'curriculum' && (
            <ContentCurriculumPage
              canManageCatalog={user.role === 'admin' || user.role === 'content' || user.role === 'content_admin'}
              canPublish={user.role === 'admin' || user.role === 'content_admin'}
            />
          )}
          {activeView === 'lessons' && <ContentLessonsPage />}
          {activeView === 'questions' && <ContentQuestionsPage />}
          {activeView === 'assessments' && <ContentAssessmentsPage />}
          {activeView === 'import-review' && (
            <ContentImportReviewPage
              canReview={user.role === 'admin' || user.role === 'content' || user.role === 'content_admin'}
              canPublish={user.role === 'admin' || user.role === 'content_admin'}
            />
          )}
          {activeView === 'knowledge-sources' && <ContentKnowledgePage />}
          {activeView === 'support' && <ContentSupportPage userEmail={user.email ?? ''} />}
        </main>
      </div>
    </div>
  )
}
