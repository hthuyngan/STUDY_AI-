import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Activity, ArrowDownLeft, ArrowUpRight, BarChart3, BookOpen, Bot, CalendarDays, Check, CheckCheck, ChevronDown, ChevronRight, CircleAlert, CircleHelp, CreditCard, GraduationCap, History, LayoutDashboard, LifeBuoy, LogOut, Menu, RefreshCw, ServerOff, Settings2, ShieldCheck, Users, X, KeyRound, BookCheck, type LucideIcon } from 'lucide-react'
import { ApiError, getAnalytics, getDashboard, type Analytics, type Dashboard, type Range } from './api'
import type { AuthUser } from './auth'
import UserManagement from './UserManagement'
import StatisticsManagement from './StatisticsManagement'
import AiManagement from './AiManagement'
import SupportManagement from './SupportManagement'
import AuditLogsManagement from './AuditLogsManagement'
import SystemSettingsManagement from './SystemSettingsManagement'
import SubscriptionsManagement from './SubscriptionsManagement'
import PaymentsManagement from './PaymentsManagement'
import AdminCoursesManagement from './AdminCoursesManagement'

type AdminView = 'dashboard' | 'statistics' | 'users' | 'permissions' | 'subscriptions' | 'finance' | 'courses' | 'ai' | 'support' | 'audit' | 'settings'
const VIEW_LABELS: Record<AdminView, string> = {
  dashboard: 'Tổng quan',
  statistics: 'Thống kê',
  users: 'Người dùng',
  permissions: 'Tổng quan',
  subscriptions: 'Gói đăng ký',
  finance: 'Tài chính',
  courses: 'Khóa học giáo viên',
  ai: 'API & Model AI',
  support: 'Hỗ trợ',
  audit: 'Nhật ký',
  settings: 'Cài đặt',
}
const NAV_GROUPS: { label: string; items: { view: AdminView; label: string; icon: LucideIcon }[] }[] = [
  { label: 'TỔNG QUAN', items: [{ view: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard }, { view: 'statistics', label: 'Thống kê', icon: BarChart3 }] },
  { label: 'QUẢN LÝ', items: [{ view: 'users', label: 'Người dùng', icon: Users }, { view: 'subscriptions', label: 'Gói đăng ký', icon: CreditCard }, { view: 'finance', label: 'Tài chính', icon: CreditCard }, { view: 'courses', label: 'Khóa học giáo viên', icon: BookCheck }] },
  { label: 'VẬN HÀNH', items: [{ view: 'ai', label: 'API & Model AI', icon: Bot }, { view: 'support', label: 'Hỗ trợ', icon: LifeBuoy }] },
  { label: 'HỆ THỐNG', items: [{ view: 'audit', label: 'Nhật ký', icon: History }, { view: 'settings', label: 'Cài đặt', icon: Settings2 }] },
]

type Resource<T> = { kind: 'loading' } | { kind: 'error'; error: ApiError } | { kind: 'ready'; data: T }
const number = (value: number) => new Intl.NumberFormat('vi-VN').format(value)
const date = (value: string, withTime = false) => /^\d{2}\/\d{2}$/.test(value) ? value : Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', ...(withTime ? { hour: '2-digit', minute: '2-digit' } as const : {}) }).format(new Date(value)) : 'Không rõ thời gian'
const ranges: Record<Range, string> = { '7d': '7 ngày gần nhất', '30d': '30 ngày gần nhất', '90d': '90 ngày gần nhất' }
function Icon({ icon: Component, ...props }: { icon: LucideIcon; size?: number; className?: string }) { return <Component size={18} strokeWidth={1.8} aria-hidden="true" {...props} /> }
function RangePicker({ value, onChange }: { value: Range; onChange: (value: Range) => void }) {
  const [open, setOpen] = useState(false)
  const container = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const dismiss = (event: MouseEvent) => { if (!container.current?.contains(event.target as Node)) setOpen(false) }
    document.addEventListener('click', dismiss)
    return () => document.removeEventListener('click', dismiss)
  }, [])
  return <div className="range-picker" ref={container} onKeyDown={e => { if (e.key === 'Escape') { setOpen(false); container.current?.querySelector('button')?.focus() } }}>
    <button className="range-trigger" aria-expanded={open} aria-controls="range-options" onClick={() => setOpen(v => !v)}><Icon icon={CalendarDays} size={16} /><span>{ranges[value]}</span><Icon icon={ChevronDown} size={14} /></button>
    {open && <div className="range-options" id="range-options" aria-label="Khoảng thời gian">{(Object.entries(ranges) as [Range, string][]).map(([key, label]) => <button key={key} aria-pressed={value === key} onClick={() => { onChange(key); setOpen(false); container.current?.querySelector('button')?.focus() }}>{label}{value === key && <Icon icon={Check} size={15} />}</button>)}</div>}
  </div>
}
function Panel({ title, subtitle, icon, children, className = '', extra }: { title: string; subtitle: string; icon: LucideIcon; children: ReactNode; className?: string; extra?: ReactNode }) {
  return <section className={`panel ${className}`}><header className="panel-header"><div><h2><Icon icon={icon} />{title}</h2><p>{subtitle}</p></div>{extra}</header>{children}</section>
}
function Empty({ icon = ServerOff, title, text }: { icon?: LucideIcon; title: string; text: string }) {
  return <div className="empty"><span className="empty-icon"><Icon icon={icon} size={24} /></span><h3>{title}</h3><p>{text}</p></div>
}
function Chart({ resource }: { resource: Resource<Analytics> }) {
  if (resource.kind === 'loading') return <div className="chart-placeholder skeleton" aria-label="Đang tải biểu đồ" />
  if (resource.kind === 'error') return <Empty title="Chưa tải được biểu đồ" text={resource.error.message} />
  const points = resource.data.trends
  if (!points.length) return <Empty icon={Activity} title="Chưa có dữ liệu theo ngày" text="Biểu đồ sẽ xuất hiện khi API có dữ liệu hoạt động trong kỳ này." />
  const max = Math.max(1, ...points.map(p => p.aiRequests))
  return <div className="chart"><div className="chart-scale">{[max, max * .75, max * .5, max * .25, 0].map((n, i) => <span key={i}>{number(Math.round(n))}</span>)}</div><div className="plot"><div className="grid-lines">{[0, 1, 2, 3, 4].map(n => <i key={n} />)}</div><div className="bars" style={{ minWidth: points.length > 14 ? points.length * 38 : undefined }}>{points.map(p => <div className="bar-column" key={p.date}><span className="bar-value">{number(p.aiRequests)}</span><div className="bar" style={{ height: `${p.aiRequests / max * 100}%` }} title={`${date(p.date)}: ${number(p.aiRequests)} lượt AI; ${number(p.aiErrors)} lỗi`} /><span className="bar-date">{date(p.date)}</span></div>)}</div></div></div>
}
function AccountMenu({ user, onLogout }: { user: AuthUser; onLogout: () => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const element = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const dismiss = (event: MouseEvent) => { if (!element.current?.contains(event.target as Node)) setOpen(false) }
    document.addEventListener('click', dismiss)
    return () => document.removeEventListener('click', dismiss)
  }, [])
  return <div className="account-control" ref={element} onKeyDown={event => { if (event.key === 'Escape') { setOpen(false); element.current?.querySelector('button')?.focus() } }}><button className="account-trigger" aria-expanded={open} aria-controls="account-menu" aria-label="Tài khoản quản trị" onClick={() => setOpen(value => !value)}><Icon icon={ShieldCheck} size={16} /><span className="account-name">{user.displayName || 'Quản trị viên'}</span><Icon icon={ChevronDown} size={14} /></button>{open && <div className="account-menu" id="account-menu"><p>{user.email}<small>Quản trị viên</small></p><button disabled={busy} onClick={async () => { setBusy(true); await onLogout(); setBusy(false) }}><Icon icon={LogOut} size={16} />{busy ? 'Đang đăng xuất…' : 'Đăng xuất'}</button></div>}</div>
}
export default function App({ user, onLogout }: { user: AuthUser; onLogout: () => Promise<void> }) {
  const [range, setRange] = useState<Range>('7d')
  const [reload, setReload] = useState(0)
  const [menu, setMenu] = useState(false)
  const [activePage, setActivePage] = useState<AdminView>(() => {
    const view = new URLSearchParams(window.location.search).get('view') as AdminView | null
    return view && view in VIEW_LABELS && view !== 'permissions' ? view : 'dashboard'
  })
  const setPage = (view: AdminView) => {
    setActivePage(view)
    const nextUrl = view === 'dashboard' ? '/admin' : `/admin?view=${view}`
    window.history.pushState({}, '', nextUrl)
  }
  useEffect(() => {
    const onPop = () => {
      const view = new URLSearchParams(window.location.search).get('view') as AdminView | null
      setActivePage(view && view in VIEW_LABELS && view !== 'permissions' ? view : 'dashboard')
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const [dashboard, setDashboard] = useState<Resource<Dashboard>>({ kind: 'loading' })
  const [analytics, setAnalytics] = useState<Resource<Analytics>>({ kind: 'loading' })
  const [allActivities, setAllActivities] = useState(false)
  const [updated, setUpdated] = useState<string | null>(null)
  useEffect(() => {
    if (activePage !== 'dashboard') return
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort('timeout'), 10000)
    setDashboard({ kind: 'loading' }); setAnalytics({ kind: 'loading' }); setUpdated(null)
    setAllActivities(false)
    const error = (e: unknown) => e instanceof ApiError ? e : new ApiError(0, 'Kết nối quá thời gian chờ. Vui lòng thử lại.')
    const dash = getDashboard(range, controller.signal).then(data => { if (!controller.signal.aborted) { setDashboard({ kind: 'ready', data }); setUpdated(new Date().toISOString()) } }).catch(e => { if (!controller.signal.aborted || controller.signal.reason === 'timeout') setDashboard({ kind: 'error', error: error(e) }) })
    const chart = getAnalytics(range, controller.signal).then(data => { if (!controller.signal.aborted) setAnalytics({ kind: 'ready', data }) }).catch(e => { if (!controller.signal.aborted || controller.signal.reason === 'timeout') setAnalytics({ kind: 'error', error: error(e) }) })
    void Promise.allSettled([dash, chart]).finally(() => window.clearTimeout(timeout))
    return () => { controller.abort(); window.clearTimeout(timeout) }
  }, [activePage, range, reload])
  useEffect(() => { const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false) }; window.addEventListener('keydown', escape); return () => window.removeEventListener('keydown', escape) }, [])
  const data = dashboard.kind === 'ready' ? dashboard.data : null
  const metrics = data?.metrics
  const isLoading = dashboard.kind === 'loading' || analytics.kind === 'loading'
  const cards: { label: string; value: number | null | undefined; icon: LucideIcon; note: string }[] = [
    { label: 'Tổng người dùng', value: metrics?.totalUsers, icon: Users, note: metrics ? `${number(metrics.newUsersInRange)} người dùng mới trong kỳ` : 'Toàn bộ tài khoản trên hệ thống' },
    { label: 'Lượt gọi AI Tutor', value: metrics?.aiRequestsInRange, icon: Bot, note: 'Tổng lượt yêu cầu trong kỳ đã chọn' },
    { label: 'Bài học hoàn thành', value: metrics?.completedLessonsTotal, icon: BookOpen, note: 'Tổng số lượt hoàn thành bài học' },
    { label: 'Yêu cầu hỗ trợ mở', value: metrics?.openSupportTicketsCount, icon: CircleHelp, note: 'Đang mở hoặc chờ xử lý' },
  ]
  const activityRows = data?.recentActivities ?? []
  const status = dashboard.kind === 'loading' ? 'Đang kết nối hệ thống' : dashboard.kind === 'error' ? 'Chưa xác minh trạng thái hệ thống' : metrics?.systemStatus === 'healthy' ? 'Hệ thống hoạt động bình thường' : `Trạng thái: ${metrics?.systemStatus || 'Không xác định'}`
  return <div className="app-shell">
    <a className="skip-link" href="#main">Đến nội dung chính</a>
    {menu && <button className="sidebar-backdrop" aria-label="Đóng điều hướng" onClick={() => setMenu(false)} />}
    <aside className={`sidebar ${menu ? 'open' : ''}`} aria-label="Điều hướng quản trị"><a className="brand" href="/admin"><span className="brand-mark"><Icon icon={GraduationCap} size={24} /></span><span>AI TUTOR<small>Không gian quản trị</small></span></a><button className="mobile-close icon-button" aria-label="Đóng menu" onClick={() => setMenu(false)}><Icon icon={X} /></button><div className="sidebar-content"><div className="workspace"><span className="workspace-icon"><Icon icon={ShieldCheck} /></span><div>Quản trị hệ thống<small>AI Tutor · Toán 12</small></div></div><nav>{NAV_GROUPS.map(group => <div key={group.label}><p className="nav-label">{group.label}</p>{group.items.map(item => <button key={item.view} className={`nav-item ${activePage === item.view ? 'active' : ''}`} onClick={() => { setPage(item.view); setMenu(false) }} aria-current={activePage === item.view ? 'page' : undefined}><Icon icon={item.icon} /><span>{item.label}</span>{activePage === item.view && <span className="active-dot" />}</button>)}</div>)}</nav></div><div className="sidebar-footer"><div className="footer-rule" /><span className="footer-brand">AI TUTOR <span>/</span> ADMIN</span><p>Không gian vận hành học tập</p></div></aside>
    <div className="main-shell"><header className="topbar"><div className="breadcrumb"><button className="mobile-menu icon-button" aria-label="Mở menu" aria-expanded={menu} onClick={() => setMenu(!menu)}><Icon icon={Menu} /></button><span>Không gian quản trị</span><Icon icon={ChevronRight} size={14} /><strong>{VIEW_LABELS[activePage]}</strong></div><AccountMenu user={user} onLogout={onLogout} /></header>
    <main id="main">{activePage==='users'?<UserManagement/>:activePage==='statistics'?<StatisticsManagement/>:activePage==='ai'?<AiManagement/>:activePage==='support'?<SupportManagement/>:activePage==='audit'?<AuditLogsManagement/>:activePage==='settings'?<SystemSettingsManagement/>:activePage==='subscriptions'?<SubscriptionsManagement/>:activePage==='finance'?<PaymentsManagement/>:activePage==='courses'?<AdminCoursesManagement/>:activePage==='dashboard'?<><div className="page-heading"><div><div className="eyebrow">TỔNG QUAN HỆ THỐNG</div><h1>Trung tâm quản trị</h1><p>Theo dõi hoạt động, nắm bắt những điều cần quan tâm.</p></div><div className="page-actions"><RangePicker value={range} onChange={setRange} /><button className="refresh-button" onClick={() => setReload(n => n + 1)} disabled={isLoading}><Icon icon={RefreshCw} className={isLoading ? 'spin' : ''} size={16} /><span>Tải lại</span></button></div></div>
    <div className="status-row"><span className={`status ${dashboard.kind === 'ready' && metrics?.systemStatus === 'healthy' ? 'healthy' : ''}`}><span className="status-dot" />{status}</span><span className="updated">{updated ? `Cập nhật lúc ${date(updated, true)}` : 'Nguồn dữ liệu · API hệ thống'}</span></div>
    {dashboard.kind === 'error' && <div className="error-banner" role="alert"><Icon icon={CircleAlert} size={20} /><div><strong>{dashboard.error.status === 401 ? 'Phiên đăng nhập chưa sẵn sàng' : dashboard.error.status === 403 ? 'Không có quyền truy cập' : 'Chưa kết nối được dữ liệu'}</strong><p>{dashboard.error.message} Các chỉ số chưa xác minh được giữ trống.</p></div></div>}
    <section className="metrics" aria-label="Chỉ số tổng quan" aria-busy={dashboard.kind === 'loading'}>{cards.map(card => <div className="metric" key={card.label}><div className="metric-label">{card.label}<Icon icon={card.icon} size={19} /></div>{dashboard.kind === 'loading' ? <div className="metric-skeleton skeleton" /> : <div className={`metric-value ${card.value == null ? 'unknown' : ''}`}>{card.value == null ? <span aria-label="Chưa có dữ liệu">—</span> : number(card.value)}</div>}<p>{card.note}</p></div>)}</section>
    <div className="dashboard-grid"><Panel title="Hoạt động AI Tutor" subtitle="Số lượt yêu cầu theo ngày" icon={Activity} className="analytics-panel" extra={<span className="chart-legend"><i />Lượt gọi AI</span>}><Chart resource={analytics} /><footer className="panel-footnote"><Icon icon={ArrowDownLeft} size={15} /><span>{metrics ? `${number(metrics.aiRequestsInRange)} lượt trong kỳ · Tỷ lệ lỗi ${number(metrics.aiErrorRatePercent)}%` : 'Biểu đồ chỉ hiển thị dữ liệu được API xác nhận.'}</span></footer></Panel>
    <Panel title="Cần quan tâm" subtitle="Các vấn đề cần bạn theo dõi" icon={CircleAlert} className="attention-panel" extra={data ? <span className="count">{number(data.attentionItems.length)}</span> : undefined}>{dashboard.kind === 'loading' ? <div className="loading-lines" aria-label="Đang tải cảnh báo"><i className="skeleton" /><i className="skeleton" /><i className="skeleton" /></div> : !data ? <Empty icon={CircleAlert} title="Chưa có thông tin xác minh" text="Danh sách sẽ được cập nhật khi kết nối dữ liệu thành công." /> : !data.attentionItems.length ? <Empty icon={CheckCheck} title="Không có mục cần chú ý" text="API không ghi nhận cảnh báo nào trong kỳ đang xem." /> : <ul className="attention-list">{data.attentionItems.map(item => <li key={item.id}><span className={`attention-icon ${item.severity === 'danger' ? 'danger' : item.severity === 'warning' ? 'warning' : ''}`}><Icon icon={CircleAlert} size={16} /></span><div><h3>{item.title}</h3><p>{item.description}</p><time>{date(item.timestamp, true)}</time></div></li>)}</ul>}</Panel></div>
    <Panel title="Hoạt động gần đây" subtitle="Những thay đổi mới nhất được ghi nhận trên hệ thống" icon={History} className="activity-panel" extra={activityRows.length > 5 ? <button className="text-button" onClick={() => setAllActivities(v => !v)}>{allActivities ? 'Thu gọn' : 'Xem tất cả'}<Icon icon={ArrowUpRight} size={15} /></button> : undefined}>{dashboard.kind === 'loading' ? <div className="loading-lines" aria-label="Đang tải hoạt động"><i className="skeleton" /><i className="skeleton" /></div> : !data ? <div className="activity-unavailable"><span className="empty-icon"><Icon icon={History} size={22} /></span><div><h3>Lịch sử hoạt động chưa sẵn sàng</h3><p>Kết nối API để xem các thao tác thực tế của quản trị viên.</p></div></div> : !activityRows.length ? <Empty icon={History} title="Chưa có hoạt động" text="API chưa ghi nhận thao tác nào trong kỳ này." /> : <div className="activity-table"><div className="activity-table-head"><span>NGƯỜI THỰC HIỆN / HOẠT ĐỘNG</span><span>ĐỐI TƯỢNG</span><span>THỜI GIAN</span></div>{activityRows.slice(0, allActivities ? undefined : 5).map(item => <div className="activity-row" key={item.id}><div className="actor"><span className="avatar">{(item.actor || '?').slice(0, 2).toLocaleUpperCase('vi-VN')}</span><div><strong>{item.actor || 'Không rõ người thực hiện'}</strong><p>{item.action}</p></div></div><span className="target" title={item.targetId}>{item.targetType || 'Không xác định'}</span><time>{date(item.timestamp, true)}</time></div>)}</div>}</Panel>
    <footer className="page-footer"><span>AI Tutor <span className="footer-dot">·</span> Quản trị học tập</span><span><Icon icon={Check} size={13} />Không gian dữ liệu thực</span></footer>
    </>:<div className="empty"><span className="empty-icon"><Icon icon={Settings2} size={24} /></span><h3>{VIEW_LABELS[activePage]}</h3><p>Phân hệ đang được triển khai ở nhóm tiếp theo.</p></div>}</main></div></div>
}
