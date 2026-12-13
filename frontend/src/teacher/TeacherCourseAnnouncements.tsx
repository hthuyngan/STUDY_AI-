import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { contentRequest, expectArray } from '../content/contentApi'

type Announcement = { id: string; title: string; body: string; isPinned: boolean; createdAt: string }

export default function TeacherCourseAnnouncements({ courseId, courseTitle, onClose }: { courseId: string; courseTitle: string; onClose?: () => void }) {
  const [items, setItems] = useState<Announcement[]>([])
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [pinned, setPinned] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true); setError('')
    try {
      const result = await contentRequest<unknown>(`/api/v1/teacher/workspace/announcements?courseId=${encodeURIComponent(courseId)}`, { signal })
      if (!signal?.aborted) setItems(expectArray<Announcement>(result, 'thông báo'))
    } catch (reason) {
      if (!signal?.aborted) setError(reason instanceof Error ? reason.message : 'Không tải được thông báo.')
    } finally { if (!signal?.aborted) setLoading(false) }
  }, [courseId])

  useEffect(() => { const controller = new AbortController(); void load(controller.signal); return () => controller.abort() }, [load])

  const publish = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving || !title.trim() || !body.trim()) return
    setSaving(true); setError(''); setNotice('')
    try {
      const created = await contentRequest<Announcement>('/api/v1/teacher/workspace/announcements', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseId, title: title.trim(), body: body.trim(), isPinned: pinned }),
      })
      setItems(current => [created, ...current].sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || Date.parse(b.createdAt) - Date.parse(a.createdAt)))
      setTitle(''); setBody(''); setPinned(false); setNotice('Đã đăng thông báo cho học viên trong khóa học.')
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không đăng được thông báo.') }
    finally { setSaving(false) }
  }

  return <section className="cm-card teacher-section" aria-label={`Thông báo khóa học ${courseTitle}`}>
    <header className="cm-header"><div><h2>Thông báo · {courseTitle}</h2><p>Học viên đã đăng ký sẽ thấy thông báo trong không gian khóa học.</p></div>{onClose && <button type="button" className="cm-btn" disabled={saving} onClick={onClose}>Đóng</button>}</header>
    {error && <div role="alert" className="cm-alert cm-alert-error">{error} <button type="button" className="cm-btn cm-btn-sm" onClick={() => void load()}>Tải lại danh sách</button></div>}
    {notice && <p role="status" className="cm-alert cm-alert-success">{notice}</p>}
    <form onSubmit={event => void publish(event)} className="teacher-modal-body">
      <div className="cm-form-group"><label htmlFor="announcement-title">Tiêu đề</label><input id="announcement-title" className="cm-input" value={title} onChange={event => setTitle(event.target.value)} maxLength={200} required disabled={saving} /></div>
      <div className="cm-form-group"><label htmlFor="announcement-body">Nội dung</label><textarea id="announcement-body" className="cm-input" value={body} onChange={event => setBody(event.target.value)} maxLength={2000} rows={4} required disabled={saving} /></div>
      <label><input type="checkbox" checked={pinned} onChange={event => setPinned(event.target.checked)} disabled={saving} /> Ghim thông báo lên đầu</label>
      <button type="submit" className="cm-btn cm-btn-primary" disabled={saving || !title.trim() || !body.trim()}>{saving ? 'Đang đăng…' : 'Đăng thông báo'}</button>
    </form>
    <h3>Đã đăng</h3>
    {loading ? <p role="status">Đang tải thông báo…</p> : items.length ? <ul className="teacher-course-announcement-list">{items.map(item => <li key={item.id}><strong>{item.isPinned ? 'Đã ghim · ' : ''}{item.title}</strong><p style={{ whiteSpace: 'pre-wrap' }}>{item.body}</p><small>{Number.isFinite(Date.parse(item.createdAt)) ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(item.createdAt)) : ''}</small></li>)}</ul> : <p>Chưa có thông báo nào.</p>}
  </section>
}
