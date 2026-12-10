import { useCallback, useEffect, useState } from 'react'
import { RefreshCw, X } from 'lucide-react'
import { listAdminRefunds, type AdminRefundRequest } from './api'

const money = (value: number) => `${new Intl.NumberFormat('vi-VN').format(value)} ₫`
const date = (value?: string | null) => value && Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'
const statusLabel: Record<string, string> = { pending_policy_gate: 'Chờ chính sách xử lý', rejected: 'Đã từ chối', completed: 'Đã xử lý' }
const destinationLabel: Record<string, string> = { wallet: 'Ví học tập', bank_manual: 'Hoàn thủ công qua ngân hàng' }

export default function RefundRequestsPanel() {
  const [items, setItems] = useState<AdminRefundRequest[]>([])
  const [selected, setSelected] = useState<AdminRefundRequest | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const result = await listAdminRefunds(AbortSignal.timeout(12000))
      setItems(result)
      setSelected(current => current ? result.find(item => item.id === current.id) ?? current : null)
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không thể tải yêu cầu hoàn tiền.') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])

  return <section className="panel" aria-labelledby="refunds-title">
    <header className="panel-header"><div><h2 id="refunds-title">Yêu cầu hoàn tiền</h2><p>Thông tin chỉ đọc. Hoàn tiền và cập nhật yêu cầu chưa khả dụng trong giao diện tài chính.</p></div><button type="button" className="um-btn-secondary" onClick={() => void load()} disabled={loading}><RefreshCw size={15}/> Làm mới</button></header>
    {error && <p className="error-banner" role="alert">{error} <button type="button" className="um-btn-secondary" onClick={() => void load()}>Thử lại</button></p>}
    {loading && !items.length ? <p role="status">Đang tải yêu cầu hoàn tiền…</p> : !loading && !items.length ? <div className="um-empty"><strong>Chưa có yêu cầu hoàn tiền</strong><span>Khi có yêu cầu mới, chúng sẽ xuất hiện tại đây.</span></div> : <div className="um-table-wrap"><table className="um-table"><thead><tr><th>NGƯỜI YÊU CẦU</th><th>GIAO DỊCH</th><th>SỐ TIỀN</th><th>TRẠNG THÁI</th><th>THỜI GIAN</th><th/></tr></thead><tbody>{items.map(item => <tr key={item.id} className={selected?.id === item.id ? 'selected' : undefined}><td><strong>{item.userId}</strong><small>{destinationLabel[item.destination] || item.destination}</small></td><td>{item.paymentOrderId}</td><td>{money(item.amountVnd)}</td><td><span className={`um-status ${item.status === 'pending_policy_gate' ? 'pending' : item.status}`}>{statusLabel[item.status] || item.status}</span></td><td>{date(item.createdAt)}</td><td><button type="button" className="um-btn-secondary" onClick={() => setSelected(item)}>Chi tiết</button></td></tr>)}</tbody></table></div>}
    {selected && <section className="um-section finance-refund-detail" aria-labelledby="refund-detail-title"><header className="panel-header"><div><span className="eyebrow">CHI TIẾT YÊU CẦU</span><h3 id="refund-detail-title">{selected.id}</h3></div><button type="button" className="um-icon" aria-label="Đóng chi tiết yêu cầu" onClick={() => setSelected(null)}><X size={17}/></button></header>
      <dl className="finance-refund-fields"><dt>Người yêu cầu</dt><dd>{selected.userId}</dd><dt>Giao dịch liên quan</dt><dd>{selected.paymentOrderId}</dd><dt>Số tiền</dt><dd>{money(selected.amountVnd)}</dd><dt>Nơi nhận yêu cầu</dt><dd>{destinationLabel[selected.destination] || selected.destination}</dd><dt>Trạng thái API</dt><dd><code>{selected.status}</code> · {statusLabel[selected.status] || selected.status}</dd><dt>Thời gian yêu cầu</dt><dd>{date(selected.createdAt)}</dd><dt>Lý do của người dùng</dt><dd>{selected.reason}</dd><dt>Người xử lý</dt><dd>{selected.reviewerId || 'Chưa có'}</dd><dt>Ghi chú xử lý</dt><dd>{selected.reviewNote || 'Chưa có'}</dd><dt>Mã chứng từ hoàn thủ công</dt><dd>{selected.bankRefundEvidenceRef || 'Chưa có'}</dd><dt>Cập nhật lần cuối</dt><dd>{date(selected.updatedAt)}</dd></dl>
      {selected.status === 'pending_policy_gate' && <p className="um-muted">Yêu cầu đang chờ chính sách xử lý; trạng thái và số dư không thể thay đổi tại đây.</p>}
    </section>}
  </section>
}
