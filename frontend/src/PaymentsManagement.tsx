import { useCallback, useEffect, useState } from 'react'
import AdminWalletsPanel from './AdminWalletsPanel'
import RefundRequestsPanel from './RefundRequestsPanel'
import { authenticatedFetch } from './auth'

type Order = { id: string; userId: string; purpose: string; amountVnd: number; planIdSnapshot?: string | null; transferReference: string; status: string; expiresAt: string; createdAt: string; bankTransactionReference?: string | null; lateTransferReference?: string | null; lateTransferAmountVnd?: number | null; lateTransferEvidence?: string | null; lateTransferResolution?: string | null }
type Page = { items: Order[]; total: number; page: number; pageSize: number }
type Audit = { id: number; actorId: string; action: string; entityId: string; detail?: string | null; createdAt: string }
type ProviderStatus = { pollingEnabled: boolean; liveTopUpConfirmation: boolean; lastSuccessAt?: string | null; lastError?: string | null; nextRequestAt?: string | null; expectedAccountMasked?: string }
const money = (n: number) => `${new Intl.NumberFormat('vi-VN').format(n)} ₫`
const date = (value: string) => new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))

async function api<T>(path: string): Promise<T> {
  const response = await authenticatedFetch(`/api/v1/${path}`, AbortSignal.timeout(20000))
  if (!response.ok) { const body = await response.json().catch(() => null) as { detail?: string } | null; throw new Error(body?.detail || `Yêu cầu thất bại (${response.status}).`) }
  return response.json() as Promise<T>
}

export default function PaymentsManagement() {
  const [page, setPage] = useState<Page | null>(null)
  const [late, setLate] = useState<Order[]>([])
  const [audit, setAudit] = useState<Audit[]>([])
  const [reconciliation, setReconciliation] = useState<unknown>(null)
  const [provider, setProvider] = useState<ProviderStatus | null>(null)
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [pageNumber, setPageNumber] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<'overview'|'orders'|'late'|'wallets'|'refunds'|'audit'>('overview')
  const [summary, setSummary] = useState<{total:number; pending:number; confirmed:number; rejected:number}|null>(null)

  const reload = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const query = new URLSearchParams({ page: String(pageNumber), pageSize: '25' })
      if (status) query.set('status', status)
      if (search.trim()) query.set('q', search.trim())
      const [orders, lateOrders, logs, check, all, pending, confirmed, rejected, providerStatus] = await Promise.all([
        api<Page>(`payments/admin/orders?${query}`), api<Order[]>('payments/admin/late-transfers'),
        api<Audit[]>('payments/admin/audit'), api<unknown>('payments/admin/reconciliation'),
        api<Page>('payments/admin/orders?page=1&pageSize=1'),
        api<Page>('payments/admin/orders?status=awaiting_verification&page=1&pageSize=1'),
        api<Page>('payments/admin/orders?status=confirmed&page=1&pageSize=1'),
        api<Page>('payments/admin/orders?status=rejected&page=1&pageSize=1'),
        api<ProviderStatus>('payments/admin/provider-status'),
      ])
      setPage(orders); setLate(lateOrders); setAudit(logs); setReconciliation(check)
      setProvider(providerStatus)
      setSummary({total:all.total,pending:pending.total,confirmed:confirmed.total,rejected:rejected.total})
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Không tải được dữ liệu tài chính.') }
    finally { setLoading(false) }
  }, [pageNumber, search, status])
  useEffect(() => { void reload() }, [reload])

  return <div className="admin-page">
    <div className="page-heading"><div><h1>Tài chính</h1><p>Chỉ xem số dư, lịch sử giao dịch và kết quả đối chiếu. Số dư chỉ thay đổi qua sổ giao dịch.</p></div><button className="um-btn-secondary" disabled={loading} onClick={() => void reload()}>Làm mới</button></div>
    {error && <p className="error-banner" role="alert">{error}</p>}
    <nav className="admin-tabs" aria-label="Phân hệ tài chính">{([['overview','Tổng quan'],['orders','Giao dịch'],['late','Nạp VietQR'],['wallets','Ví người dùng'],['refunds','Hoàn tiền'],['audit','Nhật ký']] as const).map(([key,label])=><button key={key} aria-current={tab===key?'page':undefined} className={tab===key?'active':''} onClick={() => setTab(key)}>{label}</button>)}</nav>
    {tab==='overview'&&<section className="metrics" aria-label="Chỉ số giao dịch tài chính">{[{label:'Tổng giao dịch',value:summary?.total},{label:'Chờ xác nhận',value:summary?.pending},{label:'Đã xác nhận',value:summary?.confirmed},{label:'Đã từ chối',value:summary?.rejected}].map(item=><article className="metric" key={item.label}><span className="metric-label">{item.label}</span><strong className="metric-value">{item.value==null?'—':new Intl.NumberFormat('vi-VN').format(item.value)}</strong></article>)}<p className="um-muted">Pending không phải doanh thu đã nhận. Tiền nạp ví được ghi nhận riêng và không được xác nhận thủ công tại màn hình Admin.</p></section>}
    {tab==='wallets'&&<AdminWalletsPanel/>}
    {tab==='refunds'&&<RefundRequestsPanel/>}
    {tab==='orders'&&<section className="panel"><h2>Lịch sử đơn thanh toán</h2><p>Đơn nạp ví là khoản phải trả cho người dùng cho đến khi được sử dụng.</p>
      <div className="um-toolbar"><label>Tìm kiếm<input className="um-search" value={search} onChange={e => { setSearch(e.target.value); setPageNumber(1) }} placeholder="Mã đơn, người dùng, mã chuyển khoản" /></label><label>Trạng thái<select className="cm-select" value={status} onChange={e => { setStatus(e.target.value); setPageNumber(1) }}><option value="">Tất cả</option>{['pending_payment', 'awaiting_verification', 'confirmed', 'rejected', 'expired', 'cancelled'].map(value => <option key={value}>{value}</option>)}</select></label></div>
      {loading ? <p role="status">Đang tải lịch sử thanh toán…</p> : <div className="cm-table-wrap"><table className="cm-table"><thead><tr><th>Đơn / Người dùng</th><th>Loại</th><th>Số tiền</th><th>Trạng thái</th><th>Tham chiếu ngân hàng</th><th>Ngày tạo</th></tr></thead><tbody>{!page?.items.length && <tr><td colSpan={6}>Không có đơn phù hợp.</td></tr>}{page?.items.map(order => <tr key={order.id}><td>{order.id}<small>{order.userId}</small></td><td>{order.purpose === 'wallet_topup' ? 'Nạp ví (khoản phải trả)' : `Gói ${order.planIdSnapshot ?? ''}`}</td><td>{money(order.amountVnd)}</td><td>{order.status}</td><td>{order.bankTransactionReference || '—'}</td><td>{date(order.createdAt)}</td></tr>)}</tbody></table></div>}
      <div className="um-paging"><span>{page?.total ?? 0} đơn · trang {pageNumber}</span><div><button disabled={pageNumber <= 1 || loading} onClick={() => setPageNumber(p => p - 1)}>Trước</button><button disabled={!page || pageNumber * page.pageSize >= page.total || loading} onClick={() => setPageNumber(p => p + 1)}>Tiếp</button></div></div>
    </section>}
    {tab==='late'&&<section className="panel"><h2>Lịch sử nạp VietQR</h2><p>Chuyển khoản trễ được hiển thị để tra cứu. Xác nhận tiền cần tích hợp provider và không thể thực hiện thủ công tại đây.</p><div className="cm-table-wrap"><table className="cm-table"><thead><tr><th>Đơn</th><th>Người dùng</th><th>Đơn dự kiến</th><th>Trạng thái</th><th>Chứng từ đã ghi nhận</th></tr></thead><tbody>{!late.length && <tr><td colSpan={5}>Không có giao dịch cần tra cứu.</td></tr>}{late.map(item => <tr key={item.id}><td>{item.id}</td><td>{item.userId}</td><td>{money(item.amountVnd)}</td><td>{item.lateTransferResolution || item.status}</td><td>{item.lateTransferReference ? `${item.lateTransferReference} · ${money(item.lateTransferAmountVnd ?? 0)} · ${item.lateTransferEvidence || 'Không có ghi chú'}` : 'Chưa có'}</td></tr>)}</tbody></table></div></section>}
    {tab==='overview'&&<section className="panel"><h2>Đồng bộ SePay</h2><p>{provider?.liveTopUpConfirmation ? 'Đang hoạt động' : provider?.pollingEnabled ? 'Chưa sẵn sàng' : 'Đang tắt'}</p><p>Lần đồng bộ thành công: {provider?.lastSuccessAt ? date(provider.lastSuccessAt) : 'Chưa có'}</p>{provider?.lastError && <p role="alert">Đồng bộ gặp lỗi: {provider.lastError}</p>}</section>}
    {tab==='overview'&&<section className="panel"><h2>Đối chiếu số dư ví</h2><p>Kết quả do API đối chiếu trả về; màn hình chỉ đọc.</p><pre className="finance-json">{JSON.stringify(reconciliation, null, 2)}</pre></section>}
    {tab==='audit'&&<section className="panel"><h2>Nhật ký tài chính</h2><div className="cm-table-wrap"><table className="cm-table"><thead><tr><th>Thời gian</th><th>Actor</th><th>Thao tác</th><th>Đối tượng</th><th>Chi tiết</th></tr></thead><tbody>{!audit.length && <tr><td colSpan={5}>Chưa có bản ghi.</td></tr>}{audit.map(row => <tr key={row.id}><td>{date(row.createdAt)}</td><td>{row.actorId}</td><td>{row.action}</td><td>{row.entityId}</td><td>{row.detail || '—'}</td></tr>)}</tbody></table></div></section>}
  </div>
}
