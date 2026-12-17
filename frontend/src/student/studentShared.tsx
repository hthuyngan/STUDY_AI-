import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, BookOpen, RefreshCw } from 'lucide-react'
import { getSubjects } from './studentApi'

export type State<T> = { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ready'; data: T }
export const fmt = (value: number | null | undefined, digits = 0) => value == null || !Number.isFinite(value) ? '—' : new Intl.NumberFormat('vi-VN', { maximumFractionDigits: digits }).format(value)
export const fmtDate = (value?: string | null) => value && Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(value)) : '—'
export const errorText = (e: unknown) => e instanceof Error ? e.message : 'Đã xảy ra lỗi. Vui lòng thử lại.'
export function useResource<T>(loader: (signal: AbortSignal) => Promise<T>, deps: unknown[] = []) {
  const [state, setState] = useState<State<T>>({ kind: 'loading' }); const [reload, setReload] = useState(0)
  const loaderRef = useRef(loader); loaderRef.current = loader
  // Callers provide the values that should trigger a reload; invoke the latest loader closure.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback((signal: AbortSignal) => loaderRef.current(signal), deps)
  useEffect(() => { const controller = new AbortController(); setState({ kind: 'loading' }); void run(controller.signal).then(data => { if (!controller.signal.aborted) setState({ kind: 'ready', data }) }).catch(e => { if (!controller.signal.aborted) setState({ kind: 'error', message: errorText(e) }) }); return () => controller.abort() }, [run, reload])
  return { state, reload: () => setReload(n => n + 1) }
}
export function PageHeader({ eyebrow = 'KHÔNG GIAN HỌC TẬP', title, description, action }: { eyebrow?: string; title: string; description: string; action?: React.ReactNode }) { return <header className="student-page-heading"><div><span className="student-eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>{action}</header> }
export function ErrorState({ message, retry }: { message: string; retry: () => void }) { return <div className="student-state student-error" role="alert"><AlertCircle size={19} /><div><strong>Chưa tải được dữ liệu</strong><p>{message}</p><button type="button" className="cm-btn cm-btn-sm" onClick={retry}><RefreshCw size={14} /> Thử lại</button></div></div> }
export function EmptyState({ icon: Icon = BookOpen, title, description, action }: { icon?: typeof BookOpen; title: string; description: string; action?: React.ReactNode }) { return <div className="student-empty"><span><Icon size={21} /></span><h2>{title}</h2><p>{description}</p>{action}</div> }
export function Metric({ label, value, note, icon: Icon }: { label: string; value: string; note: string; icon: typeof BookOpen }) { return <article className="student-metric"><div className="student-metric-label">{label}<Icon size={17} /></div><strong>{value}</strong><p>{note}</p></article> }
export function useSubjects() { return useResource(signal => getSubjects(signal)) }
