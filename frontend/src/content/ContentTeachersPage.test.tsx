import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

const api = vi.hoisted(() => ({ contentRequest: vi.fn() }))
vi.mock('./contentApi', () => ({
  contentRequest: api.contentRequest,
  expectArray: (value: unknown) => value,
}))

import ContentTeachersPage from './ContentTeachersPage'

afterEach(() => { cleanup(); vi.restoreAllMocks() })

describe('Content Manager teacher profiles', () => {
  it('loads real Course roster metrics and saves professional profile fields only', async () => {
    const teacher = {
      id: 'teacher-1', name: 'Nguyễn An', email: 'an@example.test', phone: '0900000000', subject: 'Toán 12',
      courses: ['Đại số'], studentCount: 8, status: 'active', joinedAt: '2026-01-01T00:00:00Z',
      qualifications: 'Thạc sĩ Toán', experienceYears: 6, bio: 'Giáo viên Toán', accountStatus: 'ACTIVE',
    }
    api.contentRequest.mockImplementation(async (path: string, init?: RequestInit) => {
      if (path.endsWith('/kpis')) return { totalTeachers: 1, activeTeaching: 1, pendingOrLeave: 0, newTeachers: 1 }
      if (init?.method === 'PATCH') return { ...teacher, bio: 'Chuyên môn Đại số' }
      return [teacher]
    })
    render(<ContentTeachersPage />)
    expect(await screen.findByText('Đại số')).toBeTruthy()
    expect(screen.getByText('8')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Hồ sơ' }))
    fireEvent.change(screen.getByLabelText('Giới thiệu chuyên môn'), { target: { value: 'Chuyên môn Đại số' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }))
    await waitFor(() => expect(api.contentRequest).toHaveBeenCalledWith('/api/v1/content/teachers/teacher-1', expect.objectContaining({ method: 'PATCH' })))
    const request = api.contentRequest.mock.calls.find(([path, init]) => path.includes('/teacher-1') && init?.method === 'PATCH')
    const body = JSON.parse(String(request?.[1]?.body)) as Record<string, unknown>
    expect(body).toEqual(expect.objectContaining({ bio: 'Chuyên môn Đại số', experienceYears: 6 }))
    expect(body).not.toHaveProperty('email')
    expect(body).not.toHaveProperty('accountStatus')
    expect(body).not.toHaveProperty('status')
    expect(await screen.findByText('Đã lưu hồ sơ chuyên môn giáo viên.')).toBeTruthy()
  })

  it('closes the profile dialog with Escape', async () => {
    api.contentRequest.mockResolvedValueOnce([{ id: 'teacher-2', name: 'Bình', email: 'binh@example.test', subject: 'Toán 12', courses: [], studentCount: 0, status: 'active', accountStatus: 'ACTIVE', joinedAt: '', phone: '', qualifications: '', experienceYears: 0, bio: '' }])
    api.contentRequest.mockResolvedValueOnce({ totalTeachers: 1, activeTeaching: 1, pendingOrLeave: 0, newTeachers: 0 })
    render(<ContentTeachersPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Hồ sơ' }))
    expect(await screen.findByRole('dialog')).toBeTruthy()
    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })
})
