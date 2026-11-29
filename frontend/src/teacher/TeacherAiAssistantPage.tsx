import { useState } from 'react'
import { AlertTriangle, Bot, Send } from 'lucide-react'
import { contentRequest, expectObject } from '../content/contentApi'
import MathRenderer from '../content/MathRenderer'

export default function TeacherAiAssistantPage() {
  const [prompt, setPrompt] = useState('')
  const [reply, setReply] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const askAi = async () => {
    if (!prompt.trim() || pending) return
    setPending(true)
    setError(null)
    setReply(null)
    try {
      const res = expectObject(
        await contentRequest<unknown>('/api/v1/teacher/workspace/ai-assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: prompt.trim() }),
        }),
        'trợ lý AI'
      )
      setReply(String(res.reply ?? res.answer ?? res.content ?? res.message ?? ''))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Trợ lý AI chưa sẵn sàng hoặc chưa cấu hình.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div>
      <div className="cm-header">
        <div>
          <h1>Trợ lý AI</h1>
          <p>Hỗ trợ soạn giáo án, gợi ý bài tập và giải đáp chuyên môn cho giáo viên.</p>
        </div>
      </div>

      {error && <div className="cm-alert cm-alert-error" role="alert"><AlertTriangle size={18} /><div>{error}</div></div>}

      <div className="cm-card">
        <div className="cm-form-group">
          <label htmlFor="teacher-ai-prompt">Yêu cầu gửi Trợ lý AI</label>
          <textarea
            id="teacher-ai-prompt"
            className="cm-textarea"
            rows={4}
            value={prompt}
            onChange={e => setPrompt(e.target.value)}
            placeholder="Ví dụ: Gợi ý 3 bài tập vận dụng về đạo hàm kèm hướng dẫn giải…"
          />
        </div>
        <button type="button" className="cm-btn cm-btn-primary" disabled={!prompt.trim() || pending} onClick={() => void askAi()}>
          <Send size={16} /> {pending ? 'Đang xử lý…' : 'Gửi yêu cầu'}
        </button>

        {reply !== null && (
          <div style={{ marginTop: 16, padding: 14, background: '#f8f9f5', borderRadius: 8, border: '1px solid #e2e4dc' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, marginBottom: 8 }}>
              <Bot size={16} /> Phản hồi từ Trợ lý AI
            </div>
            <MathRenderer content={reply || 'Không có nội dung phản hồi.'} />
          </div>
        )}
      </div>
    </div>
  )
}
