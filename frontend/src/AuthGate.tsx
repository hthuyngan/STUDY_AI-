import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, CircleAlert, Eye, EyeOff, GraduationCap, LoaderCircle, LogOut, ShieldCheck } from 'lucide-react'
import Dashboard from './App'
import ContentShell from './content/ContentShell'
import TeacherShell from './teacher/TeacherShell'
import StudentShell from './student/StudentShell'
import { AuthError, login, logout, refreshSession, restoreSession, useSession } from './auth'
import './auth.css'

function replacePath(path: string, syncStudentRoute = false) {
  if (location.pathname !== path) {
    history.replaceState(null, '', path)
    if (syncStudentRoute) window.setTimeout(() => window.dispatchEvent(new PopStateEvent('popstate')), 0)
  }
}
function learnerDestination(pathname: string, search: string) {
  if (pathname.startsWith('/student')) return `${pathname}${search}`
  if (pathname === '/profile') return '/student/profile'
  if (pathname === '/settings') return '/student/settings'
  if (pathname === '/dashboard' || pathname === '/') return '/student/overview'
  if (pathname === '/learn') return '/student/learn'
  const lesson = pathname.match(/^\/subjects\/[^/]+\/lessons\/([^/]+)$/) ?? pathname.match(/^\/learn\/[^/]+\/([^/]+)$/)
  if (lesson) return `/student/learn?lessonId=${encodeURIComponent(decodeURIComponent(lesson[1]))}`
  if (pathname === '/subjects' || pathname.startsWith('/subjects/') || pathname === '/courses' || pathname.startsWith('/courses/')) return '/student/learn'
  if (pathname === '/learning-path') return '/student/path'
  if (pathname === '/achievements') return '/student/progress'
  if (pathname === '/ai-tutor') {
    const context = new URLSearchParams(search)
    const retained = new URLSearchParams()
    for (const key of ['topic', 'lesson']) { const value = context.get(key); if (value) retained.set(key, value) }
    const query = retained.toString()
    return `/student/ai-tutor${query ? `?${query}` : ''}`
  }
  const conversation = pathname.match(/^\/ai-tutor\/([^/]+)$/)
  if (conversation) return `/student/ai-tutor/${encodeURIComponent(decodeURIComponent(conversation[1]))}${search}`
  if (pathname === '/quiz' || pathname.startsWith('/quiz/')) return pathname.endsWith('/result') ? '/student/assessments' : '/student/practice'
  if (pathname === '/exercises' || pathname.startsWith('/exercises/')) return '/student/practice'
  if (pathname === '/library') return '/student/learn'
  return '/student/overview'
}
export default function AuthGate() {
  const session = useSession()
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const [visible, setVisible] = useState(false)
  const [fields, setFields] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({ email: '', password: '' })
  const passwordRef = useRef<HTMLInputElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const pending = useRef(false)
  useEffect(() => { void restoreSession() }, [])
  useEffect(() => {
    if (session.kind === 'authenticated') {
      const role = session.user.role
      if (role === 'content') {
        document.title = 'Quản trị nội dung · AI Tutor'
        if (!location.pathname.startsWith('/content')) replacePath('/content/overview')
      } else if (role === 'teacher') {
        document.title = 'Không gian giáo viên · AI Tutor'
        if (!location.pathname.startsWith('/teacher')) replacePath('/teacher/overview')
      } else if (role === 'learner') {
        document.title = 'Không gian học tập · AI Tutor'
        const destination = learnerDestination(location.pathname, location.search)
        if (destination !== `${location.pathname}${location.search}`) replacePath(destination, true)
      } else if (role === 'admin') {
        if (location.pathname.startsWith('/content')) {
          document.title = 'Quản trị nội dung · AI Tutor'
        } else if (location.pathname.startsWith('/teacher')) {
          document.title = 'Không gian giáo viên · AI Tutor'
        } else {
          document.title = 'Trung tâm quản trị · AI Tutor'
          replacePath('/admin')
        }
      } else {
        document.title = 'Không có quyền · AI Tutor'
        replacePath('/access-denied')
      }
    } else if (session.kind !== 'checking') {
      document.title = 'Đăng nhập · AI Tutor'
      replacePath('/login')
    }
  }, [session])
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (pending.current) return
    const validation = {
      email: !fields.email.trim() ? 'Chưa nhập email.' : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim()) ? 'Email cần có tên hộp thư và tên miền hợp lệ.' : '',
      password: !fields.password ? 'Chưa nhập mật khẩu.' : '',
    }
    setErrors(validation)
    if (validation.email || validation.password) { (validation.email ? emailRef : passwordRef).current?.focus(); return }
    pending.current = true
    setBusy(true); setFormError('')
    try { await login(fields.email, fields.password); setFields({ email: '', password: '' }) }
    catch (error) {
      setFormError(error instanceof Error ? error.message : 'Chưa đăng nhập được. Vui lòng thử lại.')
      if (error instanceof AuthError && error.status === 401) {
        setFields(previous => ({ ...previous, password: '' }))
        passwordRef.current?.focus()
      }
    } finally { setBusy(false); pending.current = false }
  }
  if (session.kind === 'checking') return <div className="auth-page"><div className="session-check" role="status"><LoaderCircle size={24} className="spin" /><p>Đang xác minh phiên đăng nhập…</p></div></div>
  if (session.kind === 'authenticated' && session.user.role === 'content') return <ContentShell user={session.user} onLogout={logout} />
  if (session.kind === 'authenticated' && session.user.role === 'teacher') return <TeacherShell user={session.user} onLogout={logout} />
  if (session.kind === 'authenticated' && session.user.role === 'learner') return <StudentShell user={session.user} onLogout={logout} />
  if (session.kind === 'authenticated' && session.user.role === 'admin') {
    if (location.pathname.startsWith('/content')) return <ContentShell user={session.user} onLogout={logout} />
    if (location.pathname.startsWith('/teacher')) return <TeacherShell user={session.user} onLogout={logout} />
    return <Dashboard user={session.user} onLogout={logout} />
  }
  if (session.kind === 'authenticated') return <div className="auth-page"><section className="auth-card denied-card"><Brand /><ShieldCheck className="denied-icon" size={32} /><h1>Không có quyền truy cập</h1><p className="auth-description">Tài khoản này đã đăng nhập, nhưng không có quyền truy cập không gian quản trị.</p><button className="login-submit" disabled={busy} onClick={async () => { setBusy(true); await logout(); setBusy(false) }}><LogOut size={18} />Đăng xuất để đổi tài khoản</button></section></div>
  const notice = session.kind === 'error' ? session.message : session.message
  return <div className="auth-page"><section className="auth-card" aria-labelledby="login-title"><Brand /><div className="auth-heading"><span className="auth-eyebrow">KHÔNG GIAN QUẢN TRỊ</span><h1 id="login-title">Đăng nhập AI Tutor</h1><p className="auth-description">Sử dụng tài khoản được cấp để truy cập hệ thống.</p></div>
    {notice && <div className="auth-notice" role="status"><CircleAlert size={18} /><div><p>{notice}</p>{session.kind === 'error' && <button type="button" disabled={busy} onClick={async () => { setBusy(true); try { await refreshSession() } catch { /* session store displays the actual failure */ } finally { setBusy(false) } }}>Kiểm tra lại kết nối</button>}</div></div>}
    <form onSubmit={submit} noValidate aria-busy={busy}>
      <div className="auth-field"><label htmlFor="email">Email</label><input ref={emailRef} id="email" name="email" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus placeholder="Nhập email" value={fields.email} disabled={busy} aria-invalid={Boolean(errors.email)} aria-describedby="email-error" onChange={e => { setFields({ ...fields, email: e.target.value }); setErrors({ ...errors, email: '' }) }} /><p className="field-error" id="email-error">{errors.email}</p></div>
      <div className="auth-field"><label htmlFor="password">Mật khẩu</label><div className="password-input"><input ref={passwordRef} id="password" name="password" type={visible ? 'text' : 'password'} autoComplete="current-password" placeholder="Nhập mật khẩu" value={fields.password} disabled={busy} aria-invalid={Boolean(errors.password)} aria-describedby="password-error" onChange={e => { setFields({ ...fields, password: e.target.value }); setErrors({ ...errors, password: '' }) }} /><button type="button" disabled={busy} aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={visible} onClick={() => setVisible(v => !v)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></div><p className="field-error" id="password-error">{errors.password}</p></div>
      <div className="login-error" aria-live="polite">{formError && <p role="alert"><CircleAlert size={16} />{formError}</p>}</div><button className="login-submit" type="submit" disabled={busy}>{busy ? <LoaderCircle className="spin" size={18} /> : <ArrowRight size={18} />}<span>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</span></button>
    </form><div className="auth-security"><ShieldCheck size={16} /><span>Quyền truy cập được xác minh bởi hệ thống.</span></div>
    </section><footer className="auth-footer">AI Tutor · Nền tảng học tập thông minh</footer></div>
}
function Brand() { return <div className="auth-brand"><span className="brand-mark"><GraduationCap size={24} strokeWidth={1.8} /></span><span>AI TUTOR<small>Không gian học tập thông minh</small></span></div> }
