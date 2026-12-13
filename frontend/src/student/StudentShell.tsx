import { useEffect, useRef, useState } from 'react'
import { Activity, BookOpen, Bot, ChevronDown, ChevronRight, ClipboardCheck, CreditCard, GraduationCap, LayoutDashboard, LifeBuoy, LogOut, Menu, Settings2, Target, UserRound, X, type LucideIcon } from 'lucide-react'
import type { AuthUser } from '../auth'
import StudentWorkspace from './StudentWorkspace'
import { ContextAwareAiPopup } from './ContextAwareAiPopup'
import '../content/content.css'
import './student.css'

export type StudentView = 'overview' | 'learn' | 'courses' | 'practice' | 'assessments' | 'assignments' | 'path' | 'ai-tutor' | 'classrooms' | 'progress' | 'review' | 'support' | 'profile' | 'subscription' | 'wallet' | 'settings'
type StudentRoute = { view: StudentView; tab?: string; query?: Record<string, string> }
export const STUDENT_LABELS: Record<StudentView, string> = { overview: 'Tổng quan', learn: 'Học Toán 12', courses: 'Khóa học', practice: 'Luyện tập', assessments: 'Bài tập và kiểm tra', assignments: 'Bài tập và kiểm tra', path: 'Lộ trình và kết quả', 'ai-tutor': 'Gia sư AI', classrooms: 'Lớp học', progress: 'Lộ trình và kết quả', review: 'Luyện tập', support: 'Hỗ trợ', profile: 'Tài khoản', subscription: 'Gói học tập và ví', wallet: 'Gói học tập và ví', settings: 'Tài khoản' }
const groups: { label: string; items: { view: StudentView; icon: LucideIcon }[] }[] = [
  { label: 'HỌC TẬP', items: [{ view: 'overview', icon: LayoutDashboard }, { view: 'learn', icon: BookOpen }, { view: 'practice', icon: Activity }, { view: 'assignments', icon: ClipboardCheck }, { view: 'path', icon: Target }, { view: 'ai-tutor', icon: Bot }] },
  { label: 'KHÔNG GIAN CỦA TÔI', items: [{ view: 'courses', icon: BookOpen }] },
  { label: 'TÀI KHOẢN', items: [{ view: 'subscription', icon: CreditCard }, { view: 'profile', icon: UserRound }, { view: 'support', icon: LifeBuoy }] },
]
function normalizeRoute(view: StudentView, tab?: string): StudentRoute {
  if (view === 'classrooms') return { view: 'courses', tab: 'mine' }
  if (view === 'review') return { view: 'practice', tab: tab ?? 'review' }
  if (view === 'assessments') return { view: 'assignments', tab: tab ?? 'assessments' }
  if (view === 'progress') return { view: 'path', tab: tab ?? 'results' }
  if (view === 'wallet') return { view: 'subscription', tab: tab ?? 'wallet' }
  if (view === 'settings') return { view: 'profile', tab: tab ?? 'settings' }
  return { view, tab }
}
function routeView(): StudentRoute {
  const pathname = location.pathname
  const params = new URLSearchParams(location.search)
  if (pathname === '/student/notes' || pathname.startsWith('/student/notes/') || pathname === '/notes') return { view: 'learn' }
  if (pathname === '/ai-tutor' || pathname.startsWith('/ai-tutor/')) return { view: 'ai-tutor' }
  if (pathname === '/courses' || pathname.startsWith('/courses/')) return { view: 'courses' }
  if (pathname === '/learn' || pathname.startsWith('/learn/') || pathname === '/subjects' || pathname.startsWith('/subjects/')) return { view: 'learn' }
  if (pathname === '/learning-path') return { view: 'path' }
  if (pathname === '/profile') return { view: 'profile' }
  if (pathname === '/settings') return { view: 'profile', tab: 'settings' }
  if (pathname === '/quiz' || pathname.startsWith('/quiz/')) { const result = pathname.endsWith('/result'); const match = pathname.match(/^\/quiz\/([^/]+)/); return { view: result ? 'assignments' : 'practice', tab: result ? 'assessments' : undefined, ...(match ? { query: { sessionId: decodeURIComponent(match[1]) } } : {}) } }
  const path = pathname.replace(/^\/student\/?/, '').split('/')[0] as StudentView
  const route = path in STUDENT_LABELS ? normalizeRoute(path, params.get('tab') ?? undefined) : { view: 'overview' as const }
  if (route.view === 'assignments' && params.get('tab') === 'self-practice') return { view: 'assignments', tab: 'self-practice' }
  const legacyId = pathname.match(/^\/student\/(?:assignments|assessments|courses)\/([^/]+)/)
  if (legacyId) { const target = legacyId[0].includes('courses') ? 'courseId' : pathname.includes('/assessments/') ? 'assessmentId' : 'assignmentId'; return { ...route, tab: route.view === 'assignments' ? (pathname.includes('/assessments/') ? 'assessments' : 'assignments') : route.tab, query: { ...(route.query ?? {}), [target]: decodeURIComponent(legacyId[1]) } } }
  return route
}
function AccountMenu({ user, onLogout, onNavigate }: { user: AuthUser; onLogout: () => Promise<void>; onNavigate: (view: StudentView) => void }) {
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false); const element = useRef<HTMLDivElement>(null)
  useEffect(() => { const dismiss = (e: MouseEvent) => { if (!element.current?.contains(e.target as Node)) setOpen(false) }; document.addEventListener('click', dismiss); return () => document.removeEventListener('click', dismiss) }, [])
  return <div className="account-control" ref={element}><button type="button" className="account-trigger" aria-expanded={open} onClick={() => setOpen(v => !v)}><GraduationCap size={16} /><span className="account-name">{user.displayName || 'Học sinh'}</span><ChevronDown size={14} /></button>{open && <div className="account-menu"><p>{user.email}<small>Học sinh · Toán 12</small></p><button type="button" onClick={() => { onNavigate('profile'); setOpen(false) }}><UserRound size={16} />Hồ sơ học tập</button><button type="button" onClick={() => { onNavigate('settings'); setOpen(false) }}><Settings2 size={16} />Cài đặt tài khoản</button><button type="button" disabled={busy} onClick={async () => { setBusy(true); try { await onLogout() } finally { setBusy(false) } }}><LogOut size={16} />{busy ? 'Đang đăng xuất…' : 'Đăng xuất'}</button></div>}</div>
}
export default function StudentShell({ user, onLogout }: { user: AuthUser; onLogout: () => Promise<void> }) {
  const [initialRoute] = useState(routeView)
  const [active, setActive] = useState<StudentView>(initialRoute.view); const [activeTab, setActiveTab] = useState(initialRoute.tab); const [menuOpen, setMenuOpen] = useState(false)
  const [routeKey, setRouteKey] = useState(() => `${location.pathname}${location.search}`)
  const initialRouteQuery = initialRoute.query
  const navigate = (view: StudentView, tab?: string, query?: Record<string, string>) => {
    const destination = normalizeRoute(view, tab)
    const sameWorkspace = destination.view === active
    const params = sameWorkspace ? new URLSearchParams(location.search) : new URLSearchParams()
    if (destination.tab) params.set('tab', destination.tab)
    else params.delete('tab')
    if (query) Object.entries(query).forEach(([key, value]) => value ? params.set(key, value) : params.delete(key))
    const search = params.toString()
    const next = `/student/${destination.view}${search ? `?${search}` : ''}`
    if (`${location.pathname}${location.search}` !== next) history.pushState({}, '', next)
    setActive(destination.view); setActiveTab(destination.tab); setRouteKey(next); setMenuOpen(false)
  }
  useEffect(() => {
    if (location.pathname === '/student/notes' || location.pathname.startsWith('/student/notes/') || location.pathname === '/notes') { history.replaceState({}, '', '/student/learn'); setRouteKey('/student/learn') }
    else if (location.pathname === '/student/classrooms') { history.replaceState({}, '', '/student/courses?tab=mine'); setRouteKey('/student/courses?tab=mine') }
    else if (initialRouteQuery) { const params = new URLSearchParams(location.search); Object.entries(initialRouteQuery).forEach(([key, value]) => params.set(key, value)); history.replaceState({}, '', `${location.pathname}?${params.toString()}`); setRouteKey(`${location.pathname}?${params.toString()}`) }
    const pop = () => { const route = routeView(); if (route.query) { const params = new URLSearchParams(location.search); Object.entries(route.query).forEach(([key, value]) => params.set(key, value)); history.replaceState({}, '', `${location.pathname}?${params.toString()}`) }; setActive(route.view); setActiveTab(route.tab); setRouteKey(`${location.pathname}${location.search}`) }
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [initialRouteQuery])
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false) }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key) }, [])
  return <div className="app-shell student-shell"><a className="skip-link" href="#student-main">Đến nội dung chính</a>{menuOpen && <button className="sidebar-backdrop" aria-label="Đóng điều hướng" onClick={() => setMenuOpen(false)} />}
    <aside className={`sidebar ${menuOpen ? 'open' : ''}`} aria-label="Điều hướng học tập"><a className="brand" href="/student/overview"><span className="brand-mark"><GraduationCap size={24} /></span><span>AI TUTOR<small>Không gian học tập</small></span></a><button className="mobile-close icon-button" aria-label="Đóng menu" onClick={() => setMenuOpen(false)}><X size={18} /></button><div className="sidebar-content"><div className="workspace"><span className="workspace-icon"><BookOpen size={18} /></span><div>Toán học<small>Lớp 12 · GDPT 2018</small></div></div><nav aria-label="Các hoạt động học tập">{groups.map(group => <div key={group.label}><p className="nav-label">{group.label}</p>{group.items.map(item => { const Icon = item.icon; const selected = item.view === active; return <button type="button" key={item.view} className={`nav-item ${selected ? 'active' : ''}`} aria-current={selected ? 'page' : undefined} onClick={() => navigate(item.view)}><Icon size={18} /><span>{STUDENT_LABELS[item.view]}</span>{selected && <span className="active-dot" />}</button> })}</div>)}</nav></div><div className="sidebar-footer"><div className="footer-rule" /><span className="footer-brand">AI TUTOR <span>/</span> STUDENT</span><p>Học tập theo tiến độ của bạn</p></div></aside>
    <div className="main-shell"><header className="topbar"><nav className="breadcrumb" aria-label="Đường dẫn"><button type="button" className="mobile-menu icon-button" aria-label="Mở menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(v => !v)}><Menu size={18} /></button><span>Không gian học tập</span><ChevronRight size={14} /><strong>{STUDENT_LABELS[active]}</strong></nav><AccountMenu user={user} onLogout={onLogout} onNavigate={navigate} /></header><main id="student-main" className="student-main"><StudentWorkspace view={active} tab={activeTab} onTabChange={tab => navigate(active, tab)} user={user} navigate={navigate} routeKey={routeKey} /></main></div>
    <ContextAwareAiPopup view={active} routeKey={routeKey} />
  </div>
}
