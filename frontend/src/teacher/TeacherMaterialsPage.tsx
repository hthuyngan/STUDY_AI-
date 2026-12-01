import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, Check, Download, RefreshCw, Trash2, UploadCloud } from 'lucide-react'
import { authenticatedFetch } from '../auth'
import { contentRequest, expectArray } from '../content/contentApi'
import { teacherStatusClass, teacherStatusLabel } from './teacherStatus'

interface MaterialItem { id: string; classroomId: string; title: string; category: string; fileName: string; mimeType: string; fileSizeBytes: number; isRevoked: boolean; createdAt: string }
interface ClassroomRef { classroomId?: string; id?: string; name: string }
const MAX_BYTES = 15 * 1024 * 1024
const ACCEPTED_MIMES = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'text/markdown', 'text/plain'])
const sizeLabel = (size: number) => size < 1024 * 1024 ? `${(size / 1024).toFixed(0)} KB` : `${(size / (1024 * 1024)).toFixed(1)} MB`
const dateLabel = (value: string) => Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' }).format(new Date(value)) : '—'
const categoryLabel = (value: string) => ({ lecture_note: 'Bài giảng', worksheet: 'Phiếu bài tập', reference: 'Tài liệu tham khảo', external_link: 'Liên kết' }[value] ?? value)

export default function TeacherMaterialsPage() {
  const [materials, setMaterials] = useState<MaterialItem[]>([])
  const [classrooms, setClassrooms] = useState<ClassroomRef[]>([])
  const [classroomId, setClassroomId] = useState('')
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('lecture_note')
  const [confirmRevoke, setConfirmRevoke] = useState<string | null>(null)
  const classroomInitialized = useRef(false)

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const [classRes, materialRes] = await Promise.all([
        contentRequest<unknown>('/api/v1/teacher/classrooms', { signal }),
        contentRequest<unknown>('/api/v1/teacher/workspace/materials', { signal }),
      ])
      const list = expectArray<ClassroomRef>(classRes, 'lớp giảng dạy')
      setClassrooms(list)
      if (!classroomInitialized.current && list[0]) {
        setClassroomId(list[0].id ?? list[0].classroomId ?? '')
        classroomInitialized.current = true
      }
      setMaterials(expectArray<MaterialItem>(materialRes, 'thư viện học liệu'))
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được thư viện học liệu.')
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const visibleMaterials = useMemo(() => materials.filter(item => !classroomId || item.classroomId === classroomId), [materials, classroomId])

  const uploadFile = async () => {
    if (!file || !classroomId || !title.trim() || pending) return
    if (file.size > MAX_BYTES) { setError('Tệp vượt quá giới hạn 15 MB. Hãy chọn tệp nhỏ hơn.'); return }
    const extension = file.name.toLowerCase().split('.').pop()
    const inferredMime = !file.type && extension === 'md' ? 'text/markdown' : !file.type && extension === 'txt' ? 'text/plain' : file.type
    if (!ACCEPTED_MIMES.has(inferredMime.toLowerCase())) { setError('Định dạng chưa hỗ trợ. Dùng PDF, PNG, JPEG, WebP, Markdown hoặc văn bản thuần.'); return }
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      const formData = new FormData()
      const uploadFile = inferredMime === file.type ? file : new File([file], file.name, { type: inferredMime })
      formData.append('file', uploadFile)
      formData.append('classroomId', classroomId)
      formData.append('title', title.trim())
      formData.append('category', category)
      await contentRequest('/api/v1/teacher/workspace/materials/upload', { method: 'POST', body: formData })
      setFile(null)
      setTitle('')
      setNotice('Đã tải học liệu lên lớp.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải lên học liệu.')
    } finally {
      setPending(false)
    }
  }

  const downloadMaterial = async (material: MaterialItem) => {
    if (pending || material.isRevoked) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      const response = await authenticatedFetch(`/api/v1/teacher/workspace/materials/${encodeURIComponent(material.id)}/download`, AbortSignal.timeout(30000))
      if (!response.ok) throw new Error(response.status === 403 ? 'Bạn không có quyền tải tệp này.' : `Không tải được tệp (${response.status}).`)
      const objectUrl = URL.createObjectURL(await response.blob())
      const anchor = document.createElement('a')
      anchor.href = objectUrl
      anchor.download = material.fileName || material.title
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải học liệu.')
    } finally {
      setPending(false)
    }
  }

  const revokeMaterial = async (id: string) => {
    if (pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/teacher/workspace/materials/${encodeURIComponent(id)}`, { method: 'DELETE' })
      setMaterials(current => current.map(item => item.id === id ? { ...item, isRevoked: true } : item))
      setNotice('Đã thu hồi quyền truy cập học liệu.')
      setConfirmRevoke(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể thu hồi học liệu.')
    } finally {
      setPending(false)
    }
  }

  const selectedClassName = classrooms.find(cls => (cls.id ?? cls.classroomId) === classroomId)?.name

  return <div className="teacher-page teacher-materials">
    <header className="cm-header"><div><h1>Học liệu</h1><p>Tải và quản lý tài liệu trong các lớp bạn phụ trách.</p></div><button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}><RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới</button></header>
    {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div><strong>Không thể hoàn tất thao tác</strong><div>{error}</div></div></div>}
    {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}

    <section className="cm-card teacher-material-upload"><div className="cm-card-title">Tải học liệu lên lớp</div><div className="cm-grid-2"><div className="cm-form-group"><label htmlFor="material-class">Lớp học <span aria-hidden="true">*</span></label><select id="material-class" className="cm-select" value={classroomId} onChange={event => setClassroomId(event.target.value)}><option value="">Chọn lớp</option>{classrooms.map(cls => { const id = cls.id ?? cls.classroomId ?? ''; return <option value={id} key={id}>{cls.name}</option> })}</select></div><div className="cm-form-group"><label htmlFor="material-title">Tên học liệu <span aria-hidden="true">*</span></label><input id="material-title" className="cm-input" maxLength={200} value={title} onChange={event => setTitle(event.target.value)} /></div><div className="cm-form-group"><label htmlFor="material-category">Loại học liệu</label><select id="material-category" className="cm-select" value={category} onChange={event => setCategory(event.target.value)}><option value="lecture_note">Bài giảng</option><option value="worksheet">Phiếu bài tập</option><option value="reference">Tài liệu tham khảo</option></select></div><div className="cm-form-group"><span className="teacher-file-label">Tệp (tối đa 15 MB) <span aria-hidden="true">*</span></span><label className="teacher-file-picker" htmlFor="material-file"><span className="cm-btn cm-btn-sm">Chọn tệp</span><span className="teacher-file-name">{file?.name ?? 'Chưa chọn tệp'}</span><input id="material-file" className="teacher-file-native" type="file" aria-label="Chọn tệp học liệu. PDF, PNG, JPEG, WebP, Markdown hoặc văn bản thuần; tối đa 15 MB." accept=".pdf,.png,.jpg,.jpeg,.webp,.md,.txt,application/pdf,image/png,image/jpeg,image/webp,text/markdown,text/plain" disabled={!classroomId || pending} onChange={event => { setFile(event.target.files?.[0] ?? null); setError(null) }} /></label></div></div>{file && <p className="teacher-file-meta">{file.name} · {sizeLabel(file.size)}</p>}<div className="teacher-modal-actions"><button type="button" className="cm-btn cm-btn-primary" disabled={!classroomId || !title.trim() || !file || pending} onClick={() => void uploadFile()}><UploadCloud size={16} />{pending ? 'Đang tải lên…' : 'Tải lên học liệu'}</button></div></section>

    <section className="teacher-section"><div className="teacher-section-title"><h2>Thư viện học liệu</h2><div className="cm-actions"><select className="cm-select" aria-label="Lọc học liệu theo lớp" value={classroomId} onChange={event => setClassroomId(event.target.value)}><option value="">Tất cả lớp</option>{classrooms.map(cls => { const id = cls.id ?? cls.classroomId ?? ''; return <option value={id} key={id}>{cls.name}</option> })}</select><span className="teacher-result-count">{loading ? 'Đang tải…' : `${visibleMaterials.length} tài liệu`}</span></div></div>
      {selectedClassName && <p className="teacher-muted">Đang xem tài liệu của {selectedClassName}.</p>}
      <div className="cm-table-wrap"><table className="cm-table teacher-material-table"><thead><tr><th>Tên học liệu</th><th>Tệp</th><th>Loại</th><th>Dung lượng</th><th>Đã thêm</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{loading ? <tr><td colSpan={7}>Đang tải học liệu…</td></tr> : visibleMaterials.length === 0 ? <tr><td colSpan={7}>{materials.length ? 'Lớp này chưa có học liệu.' : 'Chưa có học liệu. Chọn lớp và tải tài liệu đầu tiên lên.'}</td></tr> : visibleMaterials.map(item => <tr key={item.id}><td><strong>{item.title}</strong></td><td>{item.fileName}</td><td>{categoryLabel(item.category)}</td><td>{sizeLabel(item.fileSizeBytes)}</td><td>{dateLabel(item.createdAt)}</td><td><span className={`cm-badge ${teacherStatusClass(item.isRevoked ? 'revoked' : 'active')}`}>{teacherStatusLabel(item.isRevoked ? 'revoked' : 'active')}</span></td><td><div className="cm-actions">{!item.isRevoked && <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => void downloadMaterial(item)}><Download size={14} /> Tải xuống</button>}{!item.isRevoked && (confirmRevoke === item.id ? <><button type="button" className="cm-btn cm-btn-sm cm-btn-danger" disabled={pending} onClick={() => void revokeMaterial(item.id)}>Xác nhận thu hồi</button><button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => setConfirmRevoke(null)}>Huỷ</button></> : <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => setConfirmRevoke(item.id)}><Trash2 size={14} /> Thu hồi</button>)}</div></td></tr>)}</tbody></table></div>
    </section>
  </div>
}
