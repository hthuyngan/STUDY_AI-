import SupportRequestForm from '../SupportRequestForm'

export default function TeacherSupportPage({ userEmail }: { userEmail: string }) {
  return (
    <div>
      <div className="cm-header">
        <div>
          <h1>Hỗ trợ</h1>
          <p>Gửi yêu cầu hỗ trợ kỹ thuật hoặc vận hành tới quản trị viên hệ thống.</p>
        </div>
      </div>
      <SupportRequestForm userEmail={userEmail} />
    </div>
  )
}
