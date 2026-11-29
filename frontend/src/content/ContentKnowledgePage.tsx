import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Check, RefreshCw, Search, Trash2 } from 'lucide-react'
import { contentRequest, expectArray } from './contentApi'

interface KnowledgeSource {
  id: string
  name?: string
  title?: string
  status?: string
  lastSyncedAt?: string
}

export default function ContentKnowledgePage() {
  const [sources, setSources] = useState<KnowledgeSource[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [retrieveResult, setRetrieveResult] = useState<unknown>(null)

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

  const syncSource = async (id: string) => {
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/content/workspace/knowledge-sources/${id}/sync`, { method: 'POST' })
      setNotice('Đã kích hoạt đồng bộ nguồn tri thức.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đồng bộ nguồn tri thức.')
    }
  }

  const deleteSource = async (id: string) => {
    setError(null)
    setNotice(null)
    try {
      await contentRequest(`/api/v1/content/workspace/knowledge-sources/${id}`, { method: 'DELETE' })
      setNotice('Đã xoá nguồn tri thức.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xoá nguồn tri thức.')
    }
  }

  const testRetrieve = async () => {
    if (!query.trim()) return
    setError(null)
    setRetrieveResult(null)
    try {
      const res = await contentRequest('/api/v1/content/workspace/knowledge-sources/retrieve-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: query.trim() }),
      })
      setRetrieveResult(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kiểm thử truy xuất thất bại hoặc chưa cấu hình vector store.')
    }
  }

  return (
    <div>
      <div className="cm-header">
        <div>
          <h1>Nguồn tri thức AI</h1>
          <p>Quản lý nguồn tài liệu tham chiếu, đồng bộ và kiểm thử truy xuất ngữ cảnh.</p>
        </div>
        <button type="button" className="cm-btn" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={16} className={loading ? 'spin' : ''} /> Làm mới
        </button>
      </div>

      {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div>{error}</div></div>}
      {notice && <div className="cm-alert cm-alert-success" role="status"><Check size={18} /><div>{notice}</div></div>}

      <div className="cm-card" style={{ marginBottom: 16 }}>
        <h2 style={{ margin: '0 0 10px', fontSize: '0.95rem' }}>Kiểm thử truy xuất (Retrieve Test)</h2>
        <div className="cm-toolbar" style={{ marginBottom: 0 }}>
          <input
            className="cm-input"
            style={{ flex: 1, minWidth: 220 }}
            placeholder="Nhập câu hỏi hoặc từ khoá kiểm thử…"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
          <button type="button" className="cm-btn cm-btn-primary" onClick={() => void testRetrieve()}>
            <Search size={16} /> Kiểm thử
          </button>
        </div>
        {Boolean(retrieveResult) && (
          <pre style={{ marginTop: 12, padding: 12, background: '#f8f9f5', borderRadius: 8, overflowX: 'auto', fontSize: '0.8rem' }}>
            {JSON.stringify(retrieveResult, null, 2)}
          </pre>
        )}
      </div>

      <div className="cm-table-wrap">
        <table className="cm-table">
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
                  <td><span className="cm-badge">{src.status || 'ready'}</span></td>
                  <td>
                    <div className="cm-actions">
                      <button type="button" className="cm-btn cm-btn-sm" onClick={() => void syncSource(src.id)}>
                        Đồng bộ
                      </button>
                      <button type="button" className="cm-btn cm-btn-sm cm-btn-danger" onClick={() => void deleteSource(src.id)}>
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
