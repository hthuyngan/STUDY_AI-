import { useState } from 'react'
import { contentRequest } from '../content/contentApi'
import MathRenderer from '../content/MathRenderer'
import { useResource } from '../student/studentShared'

type Question = { id: string; code: string | null; prompt: string; topic: string | null; type: string; difficulty: string }
type QuestionPage = { items: Question[]; total: number; page: number; pageSize: number }

export default function TeacherQuestionBankPage() {
  const [term, setTerm] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const { state, reload } = useResource(signal => {
    const params = new URLSearchParams({ search, page: String(page) })
    return contentRequest<QuestionPage>('/api/v1/teacher/question-bank?' + params, { signal })
  }, [search, page])
  const data = state.kind === 'ready' ? state.data : null

  return <section className="teacher-page">
    <header className="teacher-page-heading"><h1>Ngân hàng câu hỏi Toán 12</h1></header>
    <form className="teacher-filter-row" onSubmit={event => {
      event.preventDefault()
      setSearch(term.trim())
      setPage(1)
    }}>
      <label className="teacher-search cm-search-field">
        <input aria-label="Tìm theo nội dung, chủ đề hoặc mã" maxLength={200}
          value={term} onChange={event => setTerm(event.target.value)} placeholder="Nội dung, chủ đề hoặc mã câu hỏi" />
      </label>
      <button className="cm-btn cm-btn-primary">Tìm câu hỏi</button>
    </form>
    {state.kind === 'loading' && <p role="status">Đang tải câu hỏi…</p>}
    {state.kind === 'error' && <div role="alert"><p>{state.message}</p><button className="cm-btn" onClick={reload}>Thử lại</button></div>}
    {data && <div className="teacher-section">
      <div className="cm-table-wrap"><table className="cm-table">
        <thead><tr><th scope="col">Mã</th><th scope="col">Câu hỏi</th><th scope="col">Chủ đề</th><th scope="col">Độ khó</th></tr></thead>
        <tbody>
          {data.items.map(item => <tr key={item.id}>
            <td>{item.code ?? '—'}</td><td><MathRenderer content={item.prompt} /></td>
            <td>{item.topic ?? '—'}</td><td>{item.difficulty}</td>
          </tr>)}
          {!data.items.length && <tr><td colSpan={4}>Không tìm thấy câu hỏi đã xuất bản.</td></tr>}
        </tbody>
      </table></div>
      {data.total > data.pageSize && <nav className="teacher-filter-row" aria-label="Phân trang câu hỏi">
        <button className="cm-btn" disabled={page === 1} onClick={() => setPage(page - 1)}>Trang trước</button>
        <span>Trang {page} / {Math.ceil(data.total / data.pageSize)}</span>
        <button className="cm-btn" disabled={page * data.pageSize >= data.total} onClick={() => setPage(page + 1)}>Trang sau</button>
      </nav>}
    </div>}
  </section>
}
