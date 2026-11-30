import { useState, type FormEvent } from 'react'
import { updateProfile, type AuthUser } from '../auth'
import { errorText } from '../student/studentShared'

export default function TeacherProfilePage({ user }: { user: AuthUser }) {
  const [name, setName] = useState(user.displayName ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function save(event: FormEvent) {
    event.preventDefault()
    if (busy || !name.trim()) return
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const updated = await updateProfile(name)
      setName(updated.displayName ?? '')
      setSuccess('Đã cập nhật hồ sơ.')
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return <section className="teacher-page">
    <header className="teacher-page-heading"><h1>Hồ sơ tài khoản</h1></header>
    <form className="teacher-section cm-form-group" onSubmit={save}>
      <p>{user.email}</p>
      <label htmlFor="teacher-profile-name">Tên hiển thị</label>
      <input className="cm-input" id="teacher-profile-name" value={name} disabled={busy}
        maxLength={120} required onChange={event => setName(event.target.value)} />
      {error && <p role="alert">{error}</p>}
      {success && <p role="status">{success}</p>}
      <button className="cm-btn cm-btn-primary" disabled={busy || !name.trim() || name.trim() === user.displayName}>
        {busy ? 'Đang lưu…' : 'Lưu hồ sơ'}
      </button>
    </form>
  </section>
}
