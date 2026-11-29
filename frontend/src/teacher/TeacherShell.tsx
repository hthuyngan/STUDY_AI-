import { useEffect, useRef, useState } from 'react'
import {
  BarChart3,
  Bot,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  FileText,
  FolderOpen,
  GraduationCap,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  School,
  ShieldCheck,
  X,
  type LucideIcon,
} from 'lucide-react'
import type { AuthUser } from '../auth'
import TeacherOverviewPage from './TeacherOverviewPage'
import TeacherSchedulePage from './TeacherSchedulePage'
import TeacherClassroomsPage from './TeacherClassroomsPage'
import TeacherAssignmentsPage from './TeacherAssignmentsPage'
import TeacherMaterialsPage from './TeacherMaterialsPage'
import TeacherGradingPage from './TeacherGradingPage'
import TeacherAnalyticsPage from './TeacherAnalyticsPage'
import TeacherAiAssistantPage from './TeacherAiAssistantPage'
import TeacherSupportPage from './TeacherSupportPage'
import '../content/content.css'

export type TeacherView =
  | 'overview'
  | 'schedule'
  | 'classrooms'
  | 'assignments'
  | 'materials'
  | 'grading'
  | 'analytics'
  | 'ai-assistant'
  | 'support'

export const TEACHER_VIEW_LABELS: Record<TeacherView, string> = {
  overview: 'Tổng quan',
  schedule: 'Lịch giảng dạy',
  classrooms: 'Lớp học',
  assignments: 'Bài tập & Đề kiểm tra',
  materials: 'Học liệu',
  grading: 'Chấm điểm & Kết quả',
  analytics: 'Phân tích học tập',
  'ai-assistant': 'Trợ lý AI',
  support: 'Hỗ trợ',
}

const NAV_GROUPS: { label: string; items: { view: TeacherView; label: string; icon: LucideIcon }[] }[] = [
  {
    label: 'GIẢNG DẠY',
    items: [
      { view: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
      { view: 'schedule', label: 'Lịch giảng dạy', icon: CalendarDays },
      { view: 'classrooms', label: 'Lớp học', icon: School },
    ],
  },
  {
    label: 'HỌC LIỆU & ĐÁNH GIÁ',
    items: [
      { view: 'assignments', label: 'Bài tập & Đề kiểm tra', icon: FileText },
      { view: 'materials', label: 'Học liệu', icon: FolderOpen },
      { view: 'grading', label: 'Chấm điểm & Kết quả', icon: ClipboardCheck },
    ],
  },
  {
    label: 'PHÂN TÍCH & HỖ TRỢ',
    items: [
      { view: 'analytics', label: 'Phân tích học tập', icon: BarChart3 },
      { view: 'ai-assistant', label: 'Trợ lý AI', icon: Bot },
      { view: 'support', label: 'Hỗ trợ', icon: LifeBuoy },
    ],
  },
]

function parseTeacherRoute(): TeacherView {
  const path = location.pathname.replace(/^\/teacher\/?/, '').split('/')[0]
  if (path && path in TEACHER_VIEW_LABELS) return path as TeacherView
  const view = new URLSearchParams(location.search).get('view')
  if (view && view in TEACHER_VIEW_LABELS) return view as TeacherView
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
  const roleLabel = user.role === 'admin' ? 'Quản trị viên' : 'Giáo viên'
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
        aria-controls="teacher-account-menu"
        aria-label="Tài khoản giáo viên"
        onClick={() => setOpen(v => !v)}
      >
        <ShieldCheck size={16} strokeWidth={1.8} aria-hidden="true" />
        <span className="account-name">{user.displayName || roleLabel}</span>
        <ChevronDown size={14} strokeWidth={1.8} aria-hidden="true" />
      </button>
      {open && (
        <div className="account-menu" id="teacher-account-menu">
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

export default function TeacherShell({ user, onLogout }: { user: AuthUser; onLogout: () => Promise<void> }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeView, setActiveView] = useState<TeacherView>(parseTeacherRoute)

  const navigate = (view: TeacherView) => {
    setActiveView(view)
    const nextUrl = `/teacher/${view}`
    if (location.pathname !== nextUrl) window.history.pushState({}, '', nextUrl)
    setMenuOpen(false)
  }

  useEffect(() => {
    const onPop = () => setActiveView(parseTeacherRoute())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  return (
    <div className={`admin-shell ${menuOpen ? 'menu-open' : ''}`}>
      <aside className="sidebar" aria-label="Điều hướng giáo viên">
        <div className="sidebar-brand">
          <span className="brand-mark">
            <GraduationCap size={20} strokeWidth={1.8} aria-hidden="true" />
          </span>
          <div>
            <strong>AI TUTOR</strong>
            <small>Không gian giáo viên</small>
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
          <span>AI Tutor · Giảng dạy thông minh</span>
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
              <span>Giáo viên</span>
              <ChevronRight size={14} aria-hidden="true" />
              <strong>{TEACHER_VIEW_LABELS[activeView]}</strong>
            </nav>
          </div>
          <div className="topbar-right">
            <AccountMenu user={user} onLogout={onLogout} />
          </div>
        </header>

        <main className="content-workspace">
          {activeView === 'overview' && <TeacherOverviewPage onNavigate={navigate} />}
          {activeView === 'schedule' && <TeacherSchedulePage />}
          {activeView === 'classrooms' && <TeacherClassroomsPage />}
          {activeView === 'assignments' && <TeacherAssignmentsPage />}
          {activeView === 'materials' && <TeacherMaterialsPage />}
          {activeView === 'grading' && <TeacherGradingPage />}
          {activeView === 'analytics' && <TeacherAnalyticsPage />}
          {activeView === 'ai-assistant' && <TeacherAiAssistantPage />}
          {activeView === 'support' && <TeacherSupportPage userEmail={user.email ?? ''} />}
        </main>
      </div>
    </div>
  )
}
