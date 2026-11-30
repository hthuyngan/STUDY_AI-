import { useEffect, useRef, useState } from 'react'
import { Activity, BookOpen, Bot, CalendarDays, ChevronDown, ChevronRight, ClipboardCheck, GraduationCap, LayoutDashboard, LifeBuoy, LogOut, Menu, NotebookPen, School, Target, Trophy, X, type LucideIcon } from 'lucide-react'
import type { AuthUser } from '../auth'
import StudentWorkspace from './StudentWorkspace'
import '../content/content.css'
import './student.css'

export type StudentView = 'overview' | 'learn' | 'practice' | 'assessments' | 'assignments' | 'path' | 'ai-tutor' | 'classrooms' | 'progress' | 'review' | 'notes' | 'support'
export const STUDENT_LABELS: Record<StudentView, string> = { overview: 'Tổng quan', learn: 'Học Toán 12', practice: 'Luyện tập', assessments: 'Bài đánh giá', assignments: 'Bài tập được giao', path: 'Lộ trình học tập', 'ai-tutor': 'Gia sư AI', classrooms: 'Lớp học', progress: 'Kết quả học tập', review: 'Ôn lỗi sai', notes: 'Ghi chú', support: 'Hỗ trợ' }
const groups: { label: string; items: { view: StudentView; icon: LucideIcon }[] }[] = [
  { label: 'HỌC TẬP', items: [{ view: 'overview', icon: LayoutDashboard }, { view: 'learn', icon: BookOpen }, { view: 'path', icon: Target }] },
  { label: 'LUYỆN TẬP & ĐÁNH GIÁ', items: [{ view: 'practice', icon: ClipboardCheck }, { view: 'assessments', icon: CalendarDays }, { view: 'assignments', icon: ClipboardCheck }, { view: 'review', icon: Activity }, { view: 'progress', icon: Trophy }] },
  { label: 'KHÔNG GIAN CỦA TÔI', items: [{ view: 'ai-tutor', icon: Bot }, { view: 'classrooms', icon: School }, { view: 'notes', icon: NotebookPen }, { view: 'support', icon: LifeBuoy }] },
]
function routeView(): StudentView { const path = location.pathname.replace(/^\/student\/?/, '').split('/')[0] as StudentView; return path in STUDENT_LABELS ? path : 'overview' }
function AccountMenu({ user, onLogout }: { user: AuthUser; onLogout: () => Promise<void> }) {
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false); const element = useRef<HTMLDivElement>(null)
  useEffect(() => { const dismiss = (e: MouseEvent) => { if (!element.current?.contains(e.target as Node)) setOpen(false) }; document.addEventListener('click', dismiss); return () => document.removeEventListener('click', dismiss) }, [])
  return <div className="account-control" ref={element}><button type="button" className="account-trigger" aria-expanded={open} onClick={() => setOpen(v => !v)}><GraduationCap size={16} /><span className="account-name">{user.displayName || 'Học sinh'}</span><ChevronDown size={14} /></button>{open && <div className="account-menu"><p>{user.email}<small>Học sinh · Toán 12</small></p><button type="button" disabled={busy} onClick={async () => { setBusy(true); await onLogout(); setBusy(false) }}><LogOut size={16} />{busy ? 'Đang đăng xuất…' : 'Đăng xuất'}</button></div>}</div>
}
export default function StudentShell({ user, onLogout }: { user: AuthUser; onLogout: () => Promise<void> }) {
  const [active, setActive] = useState<StudentView>(routeView); const [menuOpen, setMenuOpen] = useState(false)
  const navigate = (view: StudentView) => { setActive(view); const next = `/student/${view}`; if (location.pathname !== next) history.pushState({}, '', next); setMenuOpen(false) }
  useEffect(() => { const pop = () => setActive(routeView()); window.addEventListener('popstate', pop); return () => window.removeEventListener('popstate', pop) }, [])
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false) }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key) }, [])
  return <div className="app-shell student-shell"><a className="skip-link" href="#student-main">Đến nội dung chính</a>{menuOpen && <button className="sidebar-backdrop" aria-label="Đóng điều hướng" onClick={() => setMenuOpen(false)} />}
    <aside className={`sidebar ${menuOpen ? 'open' : ''}`} aria-label="Điều hướng học tập"><a className="brand" href="/student/overview"><span className="brand-mark"><GraduationCap size={24} /></span><span>AI TUTOR<small>Không gian học tập</small></span></a><button className="mobile-close icon-button" aria-label="Đóng menu" onClick={() => setMenuOpen(false)}><X size={18} /></button><div className="sidebar-content"><div className="workspace"><span className="workspace-icon"><BookOpen size={18} /></span><div>Toán học<small>Lớp 12 · GDPT 2018</small></div></div><nav aria-label="Các hoạt động học tập">{groups.map(group => <div key={group.label}><p className="nav-label">{group.label}</p>{group.items.map(item => { const Icon = item.icon; const selected = item.view === active; return <button type="button" key={item.view} className={`nav-item ${selected ? 'active' : ''}`} aria-current={selected ? 'page' : undefined} onClick={() => navigate(item.view)}><Icon size={18} /><span>{STUDENT_LABELS[item.view]}</span>{selected && <span className="active-dot" />}</button> })}</div>)}</nav></div><div className="sidebar-footer"><div className="footer-rule" /><span className="footer-brand">AI TUTOR <span>/</span> STUDENT</span><p>Học tập theo tiến độ của bạn</p></div></aside>
    <div className="main-shell"><header className="topbar"><nav className="breadcrumb" aria-label="Đường dẫn"><button type="button" className="mobile-menu icon-button" aria-label="Mở menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(v => !v)}><Menu size={18} /></button><span>Không gian học tập</span><ChevronRight size={14} /><strong>{STUDENT_LABELS[active]}</strong></nav><AccountMenu user={user} onLogout={onLogout} /></header><main id="student-main" className="student-main"><StudentWorkspace view={active} user={user} navigate={navigate} /></main></div>
  </div>
}
