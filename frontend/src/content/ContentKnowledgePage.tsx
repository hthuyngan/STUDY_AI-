import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Check, Plus, RefreshCw, Search, Trash2 } from 'lucide-react'
import { contentRequest, expectArray } from './contentApi'
import { contentStatusClass, contentStatusLabel } from './contentStatus'

interface KnowledgeSource {
  id: string
  name?: string
  title?: string
  status?: string
  lastSyncedAt?: string
}

interface RetrieveChunk {
  id?: string
  title?: string
  sourceName?: string
  content?: string
  snippet?: string
  score?: number
}

export default function ContentKnowledgePage() {
  const [sources, setSources] = useState<KnowledgeSource[]>([])
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [retrieveChunks, setRetrieveChunks] = useState<RetrieveChunk[]>([])
  const [hasRetrieved, setHasRetrieved] = useState(false)

  // Add source
  const [adding, setAdding] = useState(false)
  const [newName, setNewName] = useState('')
  const [newUrl, setNewUrl] = useState('')

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError(null)
    try {
      const res = await contentRequest<unknown>('/api/v1/content/workspace/knowledge-sources', { signal })
      setSources(expectArray<KnowledgeSource>(res, 'knowledge sources'))
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'Không tải được nguồn tri thức AI.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const addSource = async () => {
    if (!newName.trim() || pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest('/api/v1/content/workspace/knowledge-sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName.trim(), title: newName.trim(), sourceUrl: newUrl.trim() || undefined }),
      })
      setNewName('')
      setNewUrl('')
      setAdding(false)
      setNotice('Đã thêm nguồn tri thức mới.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể thêm nguồn tri thức.')
    } finally {
      setPending(false)
    }
  }

  const syncSource = async (id: string) => {
    if (pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/content/workspace/knowledge-sources/${id}/sync`, { method: 'POST' })
      setNotice('Đã kích hoạt đồng bộ nguồn tri thức.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đồng bộ nguồn tri thức.')
    } finally {
      setPending(false)
    }
  }

  const deleteSource = async (id: string) => {
    if (pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/content/workspace/knowledge-sources/${id}`, { method: 'DELETE' })
      setNotice('Đã xoá nguồn tri thức.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xoá nguồn tri thức.')
    } finally {
      setPending(false)
    }
  }

  const testRetrieve = async () => {
    if (!query.trim() || pending) return
    setPending(true)
    setError(null)
    setHasRetrieved(false)
    try {
      const res = await contentRequest<unknown>('/api/v1/content/workspace/knowledge-sources/retrieve-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: query.trim() }),
      })
      const list = Array.isArray(res)
        ? (res as RetrieveChunk[])
        : res && typeof res === 'object' && 'chunks' in res && Array.isArray((res as { chunks: unknown }).chunks)
          ? (res as { chunks: RetrieveChunk[] }).chunks
          : []
      setRetrieveChunks(list)
      setHasRetrieved(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kiểm thử truy xuất thất bại hoặc chưa cấu hình vector store.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="content-knowledge">
      <div className="cm-header">
        <div>
          <h1>Nguồn tri thức AI</h1>
          <p>Quản lý nguồn tài liệu tham chiếu, đồng bộ và kiểm thử truy xuất ngữ cảnh.</p>
        </div>
        <div className="cm-actions">
          <button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới
          </button>
          <button type="button" className="cm-btn cm-btn-primary" onClick={() => setAdding(v => !v)}>
            <Plus size={16} /> Thêm nguồn
          </button>
        </div>
      </div>

      {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div>{error}</div></div>}
      {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}

      {adding && (
        <section className="cm-card content-knowledge-add">
          <header className="content-section-heading"><h2>Thêm nguồn tri thức</h2><p>Kết nối tài liệu thuộc phạm vi nội dung Toán 12.</p></header>
          <div className="cm-toolbar" style={{ marginBottom: 0 }}>
            <input className="cm-input" placeholder="Tên nguồn tri thức…" value={newName} onChange={e => setNewName(e.target.value)} />
            <input className="cm-input" placeholder="Đường dẫn / URL (tuỳ chọn)…" value={newUrl} onChange={e => setNewUrl(e.target.value)} />
            <button type="button" className="cm-btn cm-btn-primary" disabled={pending} onClick={() => void addSource()}>Lưu</button>
            <button type="button" className="cm-btn" onClick={() => setAdding(false)}>Huỷ</button>
          </div>
        </section>
      )}

      <section className="cm-card content-retrieve-panel">
        <header className="content-section-heading"><h2>Kiểm thử truy xuất</h2><p>Kiểm tra đoạn tài liệu liên quan bằng dữ liệu nguồn hiện có.</p></header>
        <div className="content-retrieve-body">
        <div className="cm-toolbar" style={{ marginBottom: 0 }}>
          <input
            className="cm-input"
            style={{ flex: 1, minWidth: 220 }}
            placeholder="Nhập câu hỏi hoặc từ khoá kiểm thử…"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
          <button type="button" className="cm-btn cm-btn-primary" disabled={pending} onClick={() => void testRetrieve()}>
            <Search size={16} /> Kiểm thử
          </button>
        </div>
        {hasRetrieved && (
          <div style={{ marginTop: 12 }}>
            {!retrieveChunks.length ? (
              <p style={{ color: '#5c665f', fontSize: '0.875rem', margin: 0 }}>Không tìm thấy đoạn ngữ cảnh phù hợp.</p>
            ) : (
              <div className="cm-table-wrap">
                <table className="cm-table">
                  <thead><tr><th>Nguồn</th><th>Nội dung trích xuất</th><th>Độ phù hợp</th></tr></thead>
                  <tbody>
                    {retrieveChunks.map((c, idx) => (
                      <tr key={c.id ?? idx}>
                        <td>{c.sourceName || c.title || '—'}</td>
                        <td>{c.content || c.snippet || '—'}</td>
                        <td>{typeof c.score === 'number' ? c.score.toFixed(2) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
        </div>
      </section>

      <section className="cm-card content-source-list">
        <header className="content-section-heading"><h2>Nguồn tri thức</h2><p>{loading ? 'Đang tải nguồn…' : `${sources.length} nguồn`}</p></header>
        <div className="cm-table-wrap"><table className="cm-table content-source-table">
          <thead>
            <tr><th>Tên nguồn</th><th>Trạng thái</th><th>Thao tác</th></tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={3}>Đang tải nguồn tri thức…</td></tr>
            ) : !sources.length ? (
              <tr><td colSpan={3}>Chưa có nguồn tri thức nào.</td></tr>
            ) : (
              sources.map(src => (
                <tr key={src.id}>
                  <td>{src.name || src.title || src.id}</td>
                  <td><span className={`cm-badge ${contentStatusClass(src.status)}`}>{contentStatusLabel(src.status || 'ready')}</span></td>
                  <td>
                    <div className="cm-actions">
                      <button type="button" className="cm-btn cm-btn-sm" disabled={pending} onClick={() => void syncSource(src.id)}>
                        Đồng bộ
                      </button>
                      <button type="button" className="cm-btn cm-btn-sm cm-btn-danger" disabled={pending} onClick={() => void deleteSource(src.id)}>
                        <Trash2 size={14} /> Xoá
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table></div>
      </section>
    </div>
  )
}
