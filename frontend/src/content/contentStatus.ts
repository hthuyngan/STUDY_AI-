export function contentStatusLabel(status?: string | null): string {
  if (!status) return 'Chưa xác định'
  const labels: Record<string, string> = {
    active: 'Đang hoạt động',
    approved: 'Đã duyệt',
    archived: 'Đã lưu trữ',
    draft: 'Bản nháp',
    failed: 'Thất bại',
    indexed: 'Đã lập chỉ mục',
    'in-review': 'Chờ kiểm duyệt',
    in_review: 'Chờ kiểm duyệt',
    open: 'Đang mở',
    pending: 'Chờ kiểm duyệt',
    'pending-review': 'Chờ kiểm duyệt',
    pending_review: 'Chờ kiểm duyệt',
    published: 'Đã xuất bản',
    ready: 'Sẵn sàng',
    rejected: 'Bị từ chối',
    revoked: 'Đã thu hồi',
    resolved: 'Đã xử lý',
    'changes-requested': 'Yêu cầu chỉnh sửa',
    changes_requested: 'Yêu cầu chỉnh sửa',
  }
  return labels[status.toLowerCase()] ?? status
}

export function contentStatusClass(status?: string | null): string {
  switch (status?.toLowerCase()) {
    case 'published':
    case 'approved':
    case 'active':
    case 'indexed':
    case 'ready':
    case 'resolved':
      return 'cm-badge-success'
    case 'pending':
    case 'pending-review':
    case 'pending_review':
    case 'in-review':
    case 'in_review':
    case 'draft':
    case 'open':
    case 'changes-requested':
    case 'changes_requested':
      return 'cm-badge-warn'
    case 'failed':
    case 'revoked':
    case 'rejected':
    case 'archived':
      return 'cm-badge-danger'
    default:
      return ''
  }
}
