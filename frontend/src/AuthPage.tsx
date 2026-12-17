import { useRef, useState, type FormEvent } from 'react'
import { ArrowRight, BookOpenCheck, BrainCircuit, CircleAlert, Eye, EyeOff, GraduationCap, LoaderCircle, ShieldCheck, Sparkles, Target } from 'lucide-react'
import { AuthError, login, register } from './auth'

export default function AuthPage({ registration, notice, onRetry }: { registration: boolean; notice?: string; onRetry?: () => Promise<unknown> }) {
  const [fields, setFields] = useState({ displayName: '', email: '', password: '', confirmPassword: '' })
  const [errors, setErrors] = useState({ displayName: '', email: '', password: '', confirmPassword: '' })
  const [visible, setVisible] = useState({ password: false, confirmPassword: false })
  const [busy, setBusy] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const [formError, setFormError] = useState('')
  const pending = useRef(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const confirmRef = useRef<HTMLInputElement>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current) return
    const nextErrors = {
      displayName: registration ? (!fields.displayName.trim() ? 'Vui lòng nhập họ tên.' : fields.displayName.trim().length > 128 ? 'Họ tên không được vượt quá 128 ký tự.' : '') : '',
      email: !fields.email.trim() ? 'Vui lòng nhập email.' : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim()) ? 'Email chưa đúng định dạng.' : '',
      password: !fields.password ? 'Vui lòng nhập mật khẩu.' : registration && (fields.password.trim().length < 8 || fields.password.length > 128) ? 'Mật khẩu cần từ 8 đến 128 ký tự.' : '',
      confirmPassword: registration && !fields.confirmPassword ? 'Vui lòng nhập lại mật khẩu.' : registration && fields.confirmPassword !== fields.password ? 'Mật khẩu nhập lại chưa khớp.' : '',
    }
    setErrors(nextErrors)
    const firstInvalid = registration && nextErrors.displayName ? nameRef : nextErrors.email ? emailRef : nextErrors.password ? passwordRef : confirmRef
    if (nextErrors.displayName || nextErrors.email || nextErrors.password || nextErrors.confirmPassword) { firstInvalid.current?.focus(); return }
    pending.current = true
    setBusy(true)
    setFormError('')
    try {
      if (registration) await register(fields.displayName, fields.email, fields.password)
      else await login(fields.email, fields.password)
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Chưa hoàn tất được yêu cầu. Vui lòng thử lại.')
      if (!registration && error instanceof AuthError && error.status === 401) {
        setFields(previous => ({ ...previous, password: '' }))
        passwordRef.current?.focus()
      }
    } finally { pending.current = false; setBusy(false) }
  }

  function updateField(field: keyof typeof fields, value: string) {
    setFields(current => ({ ...current, [field]: value }))
    setErrors(current => ({ ...current, [field]: '' }))
  }

  return <main className="auth-page">
    <div className="auth-layout">
    <section className="auth-story" aria-label="Giới thiệu AI Tutor">
      <a className="auth-brand" href="/login" aria-label="AI Tutor, đăng nhập"><span className="brand-mark"><GraduationCap size={24} strokeWidth={1.8} /></span><span>AI TUTOR<small>Không gian học tập thông minh</small></span></a>
      <div className="auth-story-copy"><span className="auth-story-kicker"><Sparkles size={14}/> HỌC TẬP CÓ ĐỊNH HƯỚNG</span><h2>Hiểu bài hôm nay.<br/><em>Tiến bộ mỗi ngày.</em></h2><p>Không gian học Toán 12 giúp bạn học theo từng chủ đề, luyện tập đúng trọng tâm và theo dõi tiến độ của mình.</p></div>
      <div className="auth-feature-list"><div><span><BookOpenCheck size={18}/></span><p><strong>Bài học có hệ thống</strong><small>Nội dung bám sát chương trình GDPT 2018</small></p></div><div><span><Target size={18}/></span><p><strong>Luyện tập đúng trọng tâm</strong><small>Chọn chương, chủ đề và mức độ phù hợp</small></p></div><div><span><BrainCircuit size={18}/></span><p><strong>Gia sư AI đồng hành</strong><small>Gợi ý và giải thích khi bạn cần</small></p></div></div>
      <div className="auth-story-footer"><span>TOÁN HỌC · LỚP 12</span><span>HỌC THEO NHỊP ĐỘ CỦA BẠN</span></div>
    </section>
    <section className="auth-card" aria-labelledby="auth-title">
      <div className="auth-heading"><span className="auth-eyebrow">{registration ? 'BẮT ĐẦU HỌC TẬP' : 'KHÔNG GIAN HỌC TẬP'}</span><h1 id="auth-title">{registration ? 'Tạo tài khoản học sinh' : 'Đăng nhập AI Tutor'}</h1><p className="auth-description">{registration ? 'Tạo tài khoản để lưu tiến độ và tiếp tục học Toán 12.' : 'Đăng nhập để tiếp tục bài học và xem tiến độ của bạn.'}</p></div>
      {notice && <div className="auth-notice" role="status"><CircleAlert size={18} /><div><p>{notice}</p>{onRetry && <button type="button" disabled={retrying} onClick={async () => { setRetrying(true); try { await onRetry() } catch { /* The session store displays the connection error. */ } finally { setRetrying(false) } }}>{retrying ? 'Đang kiểm tra…' : 'Kiểm tra lại kết nối'}</button>}</div></div>}
      <form onSubmit={submit} noValidate aria-busy={busy}>
        {registration && <div className="auth-field"><label htmlFor="register-name">Họ và tên</label><input ref={nameRef} id="register-name" name="name" autoComplete="name" maxLength={128} placeholder="Tên bạn muốn hiển thị" value={fields.displayName} disabled={busy} aria-invalid={Boolean(errors.displayName)} aria-describedby="register-name-error" onChange={event => updateField('displayName', event.target.value)} /><p className="field-error" id="register-name-error">{errors.displayName}</p></div>}
        <div className="auth-field"><label htmlFor={registration ? 'register-email' : 'login-email'}>Email</label><input ref={emailRef} id={registration ? 'register-email' : 'login-email'} name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} autoFocus={!registration} placeholder="ten@vidu.vn" value={fields.email} disabled={busy} aria-invalid={Boolean(errors.email)} aria-describedby="auth-email-error" onChange={event => updateField('email', event.target.value)} /><p className="field-error" id="auth-email-error">{errors.email}</p></div>
        <div className="auth-field"><label htmlFor={registration ? 'register-password' : 'login-password'}>Mật khẩu</label><div className="password-input"><input ref={passwordRef} id={registration ? 'register-password' : 'login-password'} name="password" type={visible.password ? 'text' : 'password'} autoComplete={registration ? 'new-password' : 'current-password'} maxLength={128} placeholder="Nhập mật khẩu" value={fields.password} disabled={busy} aria-invalid={Boolean(errors.password)} aria-describedby="auth-password-error" onChange={event => updateField('password', event.target.value)} /><button type="button" disabled={busy} aria-label={visible.password ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={visible.password} onClick={() => setVisible(current => ({ ...current, password: !current.password }))}>{visible.password ? <EyeOff size={18} /> : <Eye size={18} />}</button></div><p className="field-error" id="auth-password-error">{errors.password || (registration ? 'Từ 8 đến 128 ký tự.' : '')}</p></div>
        {registration && <div className="auth-field"><label htmlFor="register-confirm">Nhập lại mật khẩu</label><div className="password-input"><input ref={confirmRef} id="register-confirm" name="confirmPassword" type={visible.confirmPassword ? 'text' : 'password'} autoComplete="new-password" maxLength={128} placeholder="Nhập lại mật khẩu" value={fields.confirmPassword} disabled={busy} aria-invalid={Boolean(errors.confirmPassword)} aria-describedby="register-confirm-error" onChange={event => updateField('confirmPassword', event.target.value)} /><button type="button" disabled={busy} aria-label={visible.confirmPassword ? 'Ẩn mật khẩu nhập lại' : 'Hiện mật khẩu nhập lại'} aria-pressed={visible.confirmPassword} onClick={() => setVisible(current => ({ ...current, confirmPassword: !current.confirmPassword }))}>{visible.confirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div><p className="field-error" id="register-confirm-error">{errors.confirmPassword}</p></div>}
        <div className="login-error" aria-live="polite">{formError && <p role="alert"><CircleAlert size={16} />{formError}</p>}</div>
        <button className="login-submit" type="submit" disabled={busy}>{busy ? <LoaderCircle className="spin" size={18} /> : <ArrowRight size={18} />}<span>{busy ? (registration ? 'Đang tạo tài khoản…' : 'Đang đăng nhập…') : (registration ? 'Tạo tài khoản' : 'Đăng nhập')}</span></button>
      </form>
      <div className="auth-switch">{registration ? <>Đã có tài khoản? <a href="/login">Đăng nhập</a></> : <>Chưa có tài khoản? <a href="/register">Tạo tài khoản học sinh</a></>}</div>
      {!registration && <p className="auth-recovery">Cần khôi phục mật khẩu? Liên hệ quản trị viên để xác minh tài khoản.</p>}
      {registration && <p className="auth-role-note"><ShieldCheck size={15} />Đăng ký công khai chỉ tạo tài khoản học sinh. Quyền khác do quản trị viên cấp.</p>}
      {!registration && <div className="auth-security"><ShieldCheck size={16} /><span>Quyền truy cập được xác minh bởi hệ thống.</span></div>}
    </section>
    </div>
    <footer className="auth-footer">AI Tutor · Nền tảng học tập thông minh</footer>
  </main>
}
