import SupportRequestForm from '../SupportRequestForm'

export default function ContentSupportPage({ userEmail }: { userEmail: string }) {
  return (
    <div className="content-support">
      <div className="cm-header">
        <div>
          <h1>Hỗ trợ</h1>
          <p>Gửi yêu cầu hỗ trợ kỹ thuật hoặc vận hành tới quản trị viên hệ thống.</p>
        </div>
      </div>
      <section className="cm-card content-support-panel"><header className="content-section-heading"><h2>Yêu cầu hỗ trợ</h2><p>Thông tin sẽ được gửi tới quản trị viên hệ thống.</p></header><div className="content-support-body"><SupportRequestForm userEmail={userEmail} /></div></section>
    </div>
  )
}
