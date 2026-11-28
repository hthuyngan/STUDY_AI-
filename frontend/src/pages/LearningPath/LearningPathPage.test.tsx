import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LearningPathPage } from './LearningPathPage'
import * as useLearningPathModule from '@/hooks/useLearningPath'
import * as usePersonalizationModule from '@/hooks/usePersonalization'

describe('LearningPathPage — Strict Math 12 GDPT 2018 Scope', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('routes valid Math 12 stages to canonical Math 12 flow', () => {
    vi.spyOn(usePersonalizationModule, 'usePersonalization').mockReturnValue({
      data: null,
      loading: false,
      error: null,
      reload: vi.fn(),
    })

    vi.spyOn(useLearningPathModule, 'useLearningPath').mockReturnValue({
      learningPath: {
        goalTitle: 'Lộ trình Toán 12',
        targetExam: 'THPT 2025',
        daysRemaining: 180,
        overallProgress: 20,
        currentStreak: 3,
        aiSuggestion: {
          id: 'sug-1',
          title: 'Gợi ý ôn tập',
          reason: 'Luyện tập thêm',
          actionLabel: 'Học ngay',
          actionUrl: '/practice',
          topic: 'Khảo sát hàm số',
        },
        stages: [
          {
            id: 'stage-1',
            orderNumber: 1,
            title: 'Chương 1: Khảo sát hàm số',
            estimatedHours: 12,
            completedLessons: 4,
            totalLessons: 8,
            progress: 50,
            status: 'current',
            keyTopics: ['Đơn điệu', 'Cực trị'],
            primaryCourseId: 'math-12',
            primaryLessonId: 'les-m12-c1-b1',
          },
        ],
      },
      isLoading: false,
      error: null,
      reload: vi.fn(),
    })

    render(
      <MemoryRouter>
        <LearningPathPage />
      </MemoryRouter>
    )

    // Switch to Curriculum Roadmap tab
    fireEvent.click(screen.getByRole('button', { name: /Khung chương trình GDPT 2018/i }))

    // Button should link to canonical Math 12 route
    const link = screen.getByRole('link', { name: /Học tiếp giai đoạn này/i })
    expect(link).toHaveAttribute('href', '/subjects/sub_math12/lessons/les-m12-c1-b1')
  })

  it('omits non-Math12 stage action buttons and never exposes physics/chemistry/english routes', () => {
    vi.spyOn(usePersonalizationModule, 'usePersonalization').mockReturnValue({
      data: null,
      loading: false,
      error: null,
      reload: vi.fn(),
    })

    vi.spyOn(useLearningPathModule, 'useLearningPath').mockReturnValue({
      learningPath: {
        goalTitle: 'Lộ trình kiểm tra',
        targetExam: 'THPT 2025',
        daysRemaining: 180,
        overallProgress: 0,
        currentStreak: 0,
        aiSuggestion: {
          id: 'sug-2',
          title: 'Gợi ý kiểm tra',
          reason: 'Kiểm tra',
          actionLabel: 'Xem',
          actionUrl: '/practice',
          topic: 'Kiểm tra',
        },
        stages: [
          {
            id: 'stage-phys',
            orderNumber: 1,
            title: 'Chương 1 Vật lý',
            estimatedHours: 10,
            completedLessons: 0,
            totalLessons: 5,
            progress: 0,
            status: 'current',
            keyTopics: ['Dao động điều hòa'],
            primaryCourseId: 'physics',
            primaryLessonId: 'les-phys-01',
          },
          {
            id: 'stage-chem',
            orderNumber: 2,
            title: 'Chương 1 Hóa học',
            estimatedHours: 8,
            completedLessons: 0,
            totalLessons: 4,
            progress: 0,
            status: 'current',
            keyTopics: ['Ester'],
            primaryCourseId: 'chemistry',
            primaryLessonId: 'les-chem-01',
          },
          {
            id: 'stage-m10',
            orderNumber: 3,
            title: 'Chương 1 Toán 10',
            estimatedHours: 8,
            completedLessons: 0,
            totalLessons: 4,
            progress: 0,
            status: 'current',
            keyTopics: ['Mệnh đề'],
            primaryCourseId: 'sub_math10',
            primaryLessonId: 'les-m10-01',
          },
        ],
      },
      isLoading: false,
      error: null,
      reload: vi.fn(),
    })

    render(
      <MemoryRouter>
        <LearningPathPage />
      </MemoryRouter>
    )

    // Switch to Curriculum Roadmap tab
    fireEvent.click(screen.getByRole('button', { name: /Khung chương trình GDPT 2018/i }))

    // No non-Math 12 action button should be rendered
    expect(screen.queryByRole('link', { name: /Học tiếp giai đoạn này/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/physics/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/chemistry/i)).not.toBeInTheDocument()
  })
})
