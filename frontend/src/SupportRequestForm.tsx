import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CheckCircle2, CircleAlert, Send } from 'lucide-react'
import { ApiError, createSupportTicket } from './api'

interface SupportRequestFormProps {
  userEmail: string
  onSuccess?: () => void
  subjectPlaceholder?: string
}

export default function SupportRequestForm({ userEmail, onSuccess, subjectPlaceholder = 'Nhập tiêu đề yêu cầu hỗ trợ…' }: SupportRequestFormProps) {
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const submitLock = useRef(false)
  const mounted = useRef(false)

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submitting || submitLock.current) return
    const trimmedSubject = subject.trim()
    const trimmedMessage = message.trim()
    if (trimmedSubject.length < 3) {
      setError('Tiêu đề phải có ít nhất 3 ký tự.')
      return
    }
    if (!trimmedMessage) {
      setError('Vui lòng nhập nội dung yêu cầu hỗ trợ.')
      return
    }

    submitLock.current = true
    setSubmitting(true)
    setError(null)
    setSuccess(false)
    try {
      await createSupportTicket({ subject: trimmedSubject, message: trimmedMessage })
      if (mounted.current) {
        setSubject('')
        setMessage('')
        setSuccess(true)
        onSuccess?.()
      }
    } catch (err) {
      if (mounted.current) setError(err instanceof ApiError ? err.message : 'Không thể gửi yêu cầu hỗ trợ.')
    } finally {
      submitLock.current = false
      if (mounted.current) setSubmitting(false)
    }
  }

  return (
    <form className="um-form content-support-form" onSubmit={handleSubmit} noValidate>
      {error && (
        <div className="error-banner" role="alert" style={{ marginBottom: 12 }}>
          <CircleAlert size={16} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="um-toast success" role="status" style={{ position: 'static', marginBottom: 12 }}>
          <CheckCircle2 size={16} aria-hidden="true" />
          <span>Đã gửi yêu cầu hỗ trợ đến quản trị viên.</span>
        </div>
      )}
      <label>
        <span>Email tài khoản</span>
        <input type="email" value={userEmail} readOnly disabled />
      </label>
      <label style={{ marginTop: 10 }}>
        <span>Tiêu đề</span>
        <input
          type="text"
          placeholder={subjectPlaceholder}
          value={subject}
          maxLength={200}
          onChange={e => setSubject(e.target.value)}
          required
        />
      </label>
      <label style={{ marginTop: 10 }}>
        <span>Nội dung yêu cầu</span>
        <textarea
          rows={4}
          placeholder="Mô tả chi tiết vấn đề bạn đang gặp phải…"
          value={message}
          maxLength={4000}
          onChange={e => setMessage(e.target.value)}
          required
        />
      </label>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
        <button type="submit" className="um-btn-primary" disabled={submitting || !subject.trim() || !message.trim()}>
          <Send size={15} aria-hidden="true" />
          <span>{submitting ? 'Đang gửi…' : 'Gửi yêu cầu'}</span>
        </button>
      </div>
    </form>
  )
}
