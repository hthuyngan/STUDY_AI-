# PAY04–PAY07 frontend handoff

Implement wallet and checkout pages against PAYMENT_API_DOCUMENTATION.md. Use Idempotency-Key for all order/purchase creation and reuse the same key when retrying the same request. A reused key with a different request is a conflict.

Render payment success only from server status `confirmed`. `awaiting_verification` means the learner reported a transfer and is still pending admin review. Poll order detail with backoff and allow refresh. Use server `expiresAt` for countdown display, while treating API state as authoritative.

Show the QR and copied transfer reference from the order snapshot endpoint. Do not collect price for subscription checkout. Render plan benefits and pricing from GET plans. Hide admin routes from learner UI and keep backend authorization as the security boundary.

Admin payment queue needs confirm/reject dialogs, bank transaction reference input, and a late-transfer evidence/resolution workflow. The `manual_refund_required` value means a manual refund is still outstanding and is not a completed external bank refund.
