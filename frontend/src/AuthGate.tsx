import { lazy, Suspense, useEffect } from 'react'
import { LoaderCircle, LogOut, ShieldCheck } from 'lucide-react'
import { logout, refreshSession, restoreSession, useSession } from './auth'
import AuthPage from './AuthPage'
import './auth.css'

const Dashboard = lazy(() => import('./App'))
const ContentShell = lazy(() => import('./content/ContentShell'))
const TeacherShell = lazy(() => import('./teacher/TeacherShell'))
const StudentShell = lazy(() => import('./student/StudentShell'))

function RoleShellLoading() {
  return <div className="auth-page"><div className="session-check" role="status"><LoaderCircle size={24} className="spin" /><p>Đang mở không gian học tập…</p></div></div>
}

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
  if (pathname === '/courses' || pathname.startsWith('/courses/')) return '/student/courses'
  if (pathname === '/subjects' || pathname.startsWith('/subjects/')) return '/student/learn'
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
      const registration = location.pathname === '/register'
      document.title = `${registration ? 'Tạo tài khoản' : 'Đăng nhập'} · AI Tutor`
      if (!registration && location.pathname !== '/login') replacePath('/login')
    }
  }, [session])
  if (session.kind === 'checking') return <div className="auth-page"><div className="session-check" role="status"><LoaderCircle size={24} className="spin" /><p>Đang xác minh phiên đăng nhập…</p></div></div>
  if (session.kind === 'authenticated' && session.user.role === 'content') return <Suspense fallback={<RoleShellLoading />}><ContentShell user={session.user} onLogout={logout} /></Suspense>
  if (session.kind === 'authenticated' && session.user.role === 'teacher') return <Suspense fallback={<RoleShellLoading />}><TeacherShell user={session.user} onLogout={logout} /></Suspense>
  if (session.kind === 'authenticated' && session.user.role === 'learner') return <Suspense fallback={<RoleShellLoading />}><StudentShell user={session.user} onLogout={logout} /></Suspense>
  if (session.kind === 'authenticated' && session.user.role === 'admin') {
    if (location.pathname.startsWith('/content')) return <Suspense fallback={<RoleShellLoading />}><ContentShell user={session.user} onLogout={logout} /></Suspense>
    if (location.pathname.startsWith('/teacher')) return <Suspense fallback={<RoleShellLoading />}><TeacherShell user={session.user} onLogout={logout} /></Suspense>
    return <Suspense fallback={<RoleShellLoading />}><Dashboard user={session.user} onLogout={logout} /></Suspense>
  }
  if (session.kind === 'authenticated') return <div className="auth-page"><section className="auth-card denied-card"><ShieldCheck className="denied-icon" size={32} /><h1>Không có quyền truy cập</h1><p className="auth-description">Tài khoản này đã đăng nhập, nhưng không có quyền truy cập không gian quản trị.</p><button className="login-submit" onClick={() => void logout()}><LogOut size={18} />Đăng xuất để đổi tài khoản</button></section></div>
  return <AuthPage registration={location.pathname === '/register'} notice={session.message} onRetry={session.kind === 'error' ? refreshSession : undefined} />
}
