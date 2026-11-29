import { useState } from 'react'
import { CreditCard, Info, Layers, Receipt, Users } from 'lucide-react'

type SubTab = 'plans' | 'subscriptions' | 'transactions'

const PROPOSED_PLANS = [
  {
    name: 'Free — Đề xuất',
    goal: 'Trải nghiệm cơ bản cho học sinh mới',
    benefits: ['Giới hạn lượt hỏi AI Tutor mỗi ngày', 'Truy cập bài học công khai', 'Theo dõi tiến độ cơ bản'],
  },
  {
    name: 'Plus — Đề xuất',
    goal: 'Học tập thường xuyên theo chương trình',
    benefits: ['Tăng hạn mức AI Tutor và gợi ý thông minh', 'Phân tích lỗi sai chi tiết', 'Lộ trình ôn tập cá nhân hóa'],
  },
  {
    name: 'Premium — Đề xuất',
    goal: 'Ôn thi chuyên sâu và hỗ trợ ưu tiên',
    benefits: ['Hạn mức AI mở rộng toàn diện', 'Báo cáo đánh giá năng lực định kỳ', 'Hỗ trợ kỹ thuật ưu tiên'],
  },
]

export default function SubscriptionsManagement() {
  const [tab, setTab] = useState<SubTab>('plans')

  return (
    <div className="admin-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">QUẢN LÝ GÓI DỊCH VỤ</div>
          <h1>Gói đăng ký</h1>
          <p>Khung đề xuất cấu trúc gói dịch vụ, đăng ký và giao dịch (chờ phê duyệt Backend).</p>
        </div>
      </div>

      <div className="error-banner" role="status" style={{ marginBottom: 20 }}>
        <Info size={20} aria-hidden="true" />
        <div>
          <strong>Backend chưa hỗ trợ — Đề xuất chờ duyệt</strong>
          <p>
            Module Subscription &amp; Billing chưa có API/Database. Giao diện chỉ hiển thị bố cục đề xuất,
            không chứa giá, doanh thu hoặc dữ liệu giao dịch giả.
          </p>
        </div>
      </div>

      <div className="um-toolbar" role="tablist" aria-label="Phân mục gói đăng ký">
        <button
          role="tab"
          aria-selected={tab === 'plans'}
          className={tab === 'plans' ? 'um-btn-primary' : 'um-btn-secondary'}
          onClick={() => setTab('plans')}
        >
          <Layers size={15} aria-hidden="true" />
          <span>Gói dịch vụ</span>
        </button>
        <button
          role="tab"
          aria-selected={tab === 'subscriptions'}
          className={tab === 'subscriptions' ? 'um-btn-primary' : 'um-btn-secondary'}
          onClick={() => setTab('subscriptions')}
        >
          <Users size={15} aria-hidden="true" />
          <span>Đăng ký</span>
        </button>
        <button
          role="tab"
          aria-selected={tab === 'transactions'}
          className={tab === 'transactions' ? 'um-btn-primary' : 'um-btn-secondary'}
          onClick={() => setTab('transactions')}
        >
          <Receipt size={15} aria-hidden="true" />
          <span>Giao dịch</span>
        </button>
      </div>

      {tab === 'plans' && (
        <div className="kv-grid">
          {PROPOSED_PLANS.map(plan => (
            <section className="panel" key={plan.name}>
              <header className="panel-header">
                <div>
                  <h2><CreditCard size={18} aria-hidden="true" />{plan.name}</h2>
                  <p>{plan.goal}</p>
                </div>
                <span className="um-badge">Chờ duyệt</span>
              </header>
              <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--ink)', fontSize: 13.5, lineHeight: 1.7 }}>
                {plan.benefits.map(b => <li key={b}>{b}</li>)}
              </ul>
            </section>
          ))}
        </div>
      )}

      {tab === 'subscriptions' && (
        <section className="panel">
          <div className="empty">
            <span className="empty-icon"><Users size={24} aria-hidden="true" /></span>
            <h3>Chưa có API/backend cho danh sách đăng ký</h3>
            <p>Chỉ hiển thị bố cục và trạng thái chờ Backend; không tạo dữ liệu giả.</p>
          </div>
        </section>
      )}

      {tab === 'transactions' && (
        <section className="panel">
          <div className="empty">
            <span className="empty-icon"><Receipt size={24} aria-hidden="true" /></span>
            <h3>Chưa có API/backend cho lịch sử giao dịch</h3>
            <p>Chỉ hiển thị bố cục và trạng thái chờ Backend; không tạo dữ liệu giả.</p>
          </div>
        </section>
      )}
    </div>
  )
}
