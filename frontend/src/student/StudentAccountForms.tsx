import { useState, type FormEvent } from 'react'
import { Check, CircleAlert, LoaderCircle, Save, ShieldCheck } from 'lucide-react'
import { changePassword, updateProfile, type AuthUser } from '../auth'

export function StudentProfileEditor({ user }: { user: AuthUser }) {
  const [name, setName] = useState(user.displayName ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  async function submit(event: FormEvent) {
    event.preventDefault()
    const normalized = name.trim()
    if (!normalized || normalized.length > 128) { setError('Họ tên cần có từ 1 đến 128 ký tự.'); return }
    setBusy(true); setError(''); setSaved(false)
    try { await updateProfile(normalized); setSaved(true) }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Chưa cập nhật được hồ sơ.') }
    finally { setBusy(false) }
  }
  return <section className="student-surface student-account-form"><div><h2>Thông tin cá nhân</h2><p>Email được dùng để đăng nhập và chỉ có thể đổi qua quản trị viên.</p></div><form onSubmit={submit} noValidate><div className="auth-field"><label htmlFor="student-display-name">Họ và tên</label><input id="student-display-name" autoComplete="name" maxLength={128} value={name} disabled={busy} aria-invalid={Boolean(error)} onChange={event => { setName(event.target.value); setSaved(false); setError('') }} /></div>{error && <p className="account-form-error" role="alert"><CircleAlert size={15} />{error}</p>}{saved && <p className="account-form-success" role="status"><Check size={15} />Đã cập nhật hồ sơ.</p>}<button className="cm-btn cm-btn-primary" disabled={busy || name.trim() === (user.displayName ?? '').trim()}>{busy ? <LoaderCircle size={15} className="spin" /> : <Save size={15} />}Lưu thay đổi</button></form></section>
}

export function ChangePasswordForm() {
  const [fields, setFields] = useState({ current: '', next: '', confirm: '' })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!fields.current) { setError('Vui lòng nhập mật khẩu hiện tại.'); return }
    if (fields.next.trim().length < 8 || fields.next.length > 128) { setError('Mật khẩu mới cần từ 8 đến 128 ký tự.'); return }
    if (fields.next !== fields.confirm) { setError('Mật khẩu nhập lại chưa khớp.'); return }
    setBusy(true); setError(''); setNotice('')
    try {
      await changePassword(fields.current, fields.next)
      setFields({ current: '', next: '', confirm: '' })
      setNotice('Đã đổi mật khẩu. Các thiết bị khác sẽ cần đăng nhập lại khi phiên hiện tại của họ hết hạn.')
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Chưa đổi được mật khẩu.') }
    finally { setBusy(false) }
  }
  return <section className="student-surface student-account-form"><div><h2>Đổi mật khẩu</h2><p>Mật khẩu từ 8 đến 128 ký tự. Bạn cần xác nhận mật khẩu hiện tại.</p></div><form onSubmit={submit} noValidate>
    <div className="auth-field"><label htmlFor="current-password">Mật khẩu hiện tại</label><input id="current-password" type="password" autoComplete="current-password" maxLength={128} value={fields.current} disabled={busy} onChange={event => setFields(current => ({ ...current, current: event.target.value }))} /></div>
    <div className="auth-field"><label htmlFor="new-password">Mật khẩu mới</label><input id="new-password" type="password" autoComplete="new-password" maxLength={128} value={fields.next} disabled={busy} onChange={event => setFields(current => ({ ...current, next: event.target.value }))} /></div>
    <div className="auth-field"><label htmlFor="confirm-new-password">Nhập lại mật khẩu mới</label><input id="confirm-new-password" type="password" autoComplete="new-password" maxLength={128} value={fields.confirm} disabled={busy} onChange={event => setFields(current => ({ ...current, confirm: event.target.value }))} /></div>
    {error && <p className="account-form-error" role="alert"><CircleAlert size={15} />{error}</p>}{notice && <p className="account-form-success" role="status"><ShieldCheck size={15} />{notice}</p>}
    <button className="cm-btn cm-btn-primary" disabled={busy}>{busy ? <LoaderCircle size={15} className="spin" /> : <ShieldCheck size={15} />}Cập nhật mật khẩu</button>
  </form></section>
}
