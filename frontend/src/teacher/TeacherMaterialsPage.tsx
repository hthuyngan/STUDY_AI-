import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Check, Download, RefreshCw, Trash2, UploadCloud } from 'lucide-react'
import { contentRequest, expectArray } from '../content/contentApi'

interface MaterialItem {
  id: string
  title?: string
  fileName?: string
  contentType?: string
  createdAt?: string
}

export default function TeacherMaterialsPage() {
  const [materials, setMaterials] = useState<MaterialItem[]>([])
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const res = await contentRequest<unknown>('/api/v1/teacher/workspace/materials', { signal })
      setMaterials(expectArray<MaterialItem>(res, 'học liệu'))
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

  const uploadFile = async () => {
    if (!file || pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      const formData = new FormData()
      formData.append('file', file)
      if (title.trim()) formData.append('title', title.trim())
      await contentRequest('/api/v1/teacher/workspace/materials/upload', {
        method: 'POST',
        body: formData,
      })
      setFile(null)
      setTitle('')
      setNotice('Đã tải lên học liệu thành công.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải lên học liệu.')
    } finally {
      setPending(false)
    }
  }

  const deleteMaterial = async (id: string) => {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      await contentRequest(`/api/v1/teacher/workspace/materials/${id}`, { method: 'DELETE' })
      setNotice('Đã xoá học liệu.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xoá học liệu.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div>
      <div className="cm-header">
        <div>
          <h1>Học liệu</h1>
          <p>Quản lý tài liệu giảng dạy, tải lên và chia sẻ cho lớp học.</p>
        </div>
        <button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới
        </button>
      </div>

      {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div>{error}</div></div>}
      {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}

      <div className="cm-card" style={{ marginBottom: 16 }}>
        <div className="cm-toolbar" style={{ marginBottom: 0 }}>
          <input className="cm-input" placeholder="Tên học liệu (tuỳ chọn)…" value={title} onChange={e => setTitle(e.target.value)} />
          <input type="file" className="cm-input" onChange={e => setFile(e.target.files?.[0] ?? null)} />
          <button type="button" className="cm-btn cm-btn-primary" disabled={!file || pending} onClick={() => void uploadFile()}>
            <UploadCloud size={16} /> Tải lên
          </button>
        </div>
      </div>

      <div className="cm-table-wrap">
        <table className="cm-table">
          <thead><tr><th>Tên học liệu</th><th>Loại</th><th>Thao tác</th></tr></thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={3}>Đang tải học liệu…</td></tr>
            ) : !materials.length ? (
              <tr><td colSpan={3}>Chưa có học liệu nào.</td></tr>
            ) : (
              materials.map(m => (
                <tr key={m.id}>
                  <td><strong>{m.title || m.fileName || m.id}</strong></td>
                  <td><span className="cm-badge">{m.contentType || 'file'}</span></td>
                  <td>
                    <div className="cm-actions">
                      <a className="cm-btn cm-btn-sm" href={`/api/v1/teacher/workspace/materials/${m.id}/download`} target="_blank" rel="noreferrer">
                        <Download size={14} /> Tải xuống
                      </a>
                      <button type="button" className="cm-btn cm-btn-sm cm-btn-danger" disabled={pending} onClick={() => void deleteMaterial(m.id)}>
                        <Trash2 size={14} /> Xoá
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
