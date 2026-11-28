import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { LegacyCoursesRedirect, LegacyLearnRedirect } from '@/routes/learnerRoutes'
import { LessonBottomBar } from '@/components/lesson/LessonBottomBar'
import { LessonPage } from '@/pages/Lesson/LessonPage'
import { AiChatProvider } from '@/context/AiChatContext'

// Mock auth
vi.mock('@/auth/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'usr_test', displayName: 'Học sinh', role: 'learner' },
    isAuthenticated: true,
    role: 'learner',
    logout: vi.fn(),
  }),
}))

// Mock useLesson with a stable object reference to prevent infinite useEffect loops
const MOCK_MATH12_LESSON = {
  id: 'les-1',
  title: 'Bài học Toán 12',
  chapterTitle: 'Chương 1',
  subjectName: 'Toán học 12',
  durationMinutes: 45,
  xp: 50,
  previousLessonId: 'les_prev',
  nextLessonId: 'les_next',
  content: { introduction: 'Giới thiệu' },
  learningObjectives: [],
  skills: [],
}

vi.mock('@/hooks/useLesson', () => ({
  useLesson: (subjectId: string | undefined, lessonId: string | undefined) => ({
    lesson: subjectId === 'sub_math12'
      ? (lessonId && lessonId !== MOCK_MATH12_LESSON.id
          ? { ...MOCK_MATH12_LESSON, id: lessonId }
          : MOCK_MATH12_LESSON)
      : null,
    outline: [],
    isLoading: false,
    error: null,
    isBookmarked: false,
    toggleBookmark: vi.fn(),
    reload: vi.fn(),
  }),
}))

// Helper to inspect location
function LocationDisplay() {
  const location = useLocation()
  return <div data-testid="location-display">{location.pathname}</div>
}

describe('Fail-Closed Learner Routing & Navigation (Math 12 Only)', () => {
  describe('LegacyCoursesRedirect', () => {
    it('redirects missing courseId to safe /subjects catalog', () => {
      render(
        <MemoryRouter initialEntries={['/courses']}>
          <Routes>
            <Route path="/courses" element={<LegacyCoursesRedirect />} />
            <Route path="/subjects" element={<LocationDisplay />} />
          </Routes>
        </MemoryRouter>
      )
      expect(screen.getByTestId('location-display').textContent).toBe('/subjects')
    })

    it('redirects non-Math12 courseId (physics) to safe /subjects catalog', () => {
      render(
        <MemoryRouter initialEntries={['/courses/physics']}>
          <Routes>
            <Route path="/courses/:courseId" element={<LegacyCoursesRedirect />} />
            <Route path="/subjects" element={<LocationDisplay />} />
            <Route path="/subjects/:subjectId" element={<LocationDisplay />} />
          </Routes>
        </MemoryRouter>
      )
      expect(screen.getByTestId('location-display').textContent).toBe('/subjects')
    })

    it('redirects legacy grade 10/11 courseId (sub_math10) to safe /subjects catalog', () => {
      render(
        <MemoryRouter initialEntries={['/courses/sub_math10']}>
          <Routes>
            <Route path="/courses/:courseId" element={<LegacyCoursesRedirect />} />
            <Route path="/subjects" element={<LocationDisplay />} />
            <Route path="/subjects/:subjectId" element={<LocationDisplay />} />
          </Routes>
        </MemoryRouter>
      )
      expect(screen.getByTestId('location-display').textContent).toBe('/subjects')
    })

    it('redirects valid Math 12 alias (toan-12) to canonical /subjects/sub_math12', () => {
      render(
        <MemoryRouter initialEntries={['/courses/toan-12']}>
          <Routes>
            <Route path="/courses/:courseId" element={<LegacyCoursesRedirect />} />
            <Route path="/subjects/:subjectId" element={<LocationDisplay />} />
          </Routes>
        </MemoryRouter>
      )
      expect(screen.getByTestId('location-display').textContent).toBe('/subjects/sub_math12')
    })
  })

  describe('LegacyLearnRedirect', () => {
    it('redirects non-Math12 lesson route (/courses/physics/lessons/les-1) to /subjects', () => {
      render(
        <MemoryRouter initialEntries={['/courses/physics/lessons/les-1']}>
          <Routes>
            <Route path="/courses/:courseId/lessons/:lessonId" element={<LegacyLearnRedirect />} />
            <Route path="/subjects" element={<LocationDisplay />} />
            <Route path="/subjects/:subjectId/lessons/:lessonId" element={<LocationDisplay />} />
          </Routes>
        </MemoryRouter>
      )
      expect(screen.getByTestId('location-display').textContent).toBe('/subjects')
    })

    it('redirects valid Math 12 lesson route to canonical /subjects/sub_math12/lessons/:lessonId', () => {
      render(
        <MemoryRouter initialEntries={['/courses/sub_math12/lessons/les-1']}>
          <Routes>
            <Route path="/courses/:courseId/lessons/:lessonId" element={<LegacyLearnRedirect />} />
            <Route path="/subjects/:subjectId/lessons/:lessonId" element={<LocationDisplay />} />
          </Routes>
        </MemoryRouter>
      )
      expect(screen.getByTestId('location-display').textContent).toBe('/subjects/sub_math12/lessons/les-1')
    })
  })

  describe('LessonPage Fail-Closed Rendering', () => {
    it('displays PageErrorState when rendered with completely missing subject/course info', () => {
      render(
        <MemoryRouter initialEntries={['/direct-lesson/les-1']}>
          <AiChatProvider>
            <Routes>
              <Route path="/direct-lesson/:lessonId" element={<LessonPage />} />
            </Routes>
          </AiChatProvider>
        </MemoryRouter>
      )

      expect(screen.getByText(/Môn học không hợp lệ/i)).toBeInTheDocument()
      expect(screen.getByText(/Không tìm thấy thông tin môn học hợp lệ/i)).toBeInTheDocument()
    })

    it('displays PageErrorState when rendered with out-of-scope subject (physics)', () => {
      render(
        <MemoryRouter initialEntries={['/subjects/physics/lessons/les-1']}>
          <AiChatProvider>
            <Routes>
              <Route path="/subjects/:subjectId/lessons/:lessonId" element={<LessonPage />} />
            </Routes>
          </AiChatProvider>
        </MemoryRouter>
      )

      expect(screen.getByText(/Môn học không hợp lệ/i)).toBeInTheDocument()
      expect(screen.getByText(/hệ thống chỉ hỗ trợ môn Toán lớp 12 GDPT 2018/i)).toBeInTheDocument()
    })

    it('displays PageErrorState when rendered with legacy sub_math10', () => {
      render(
        <MemoryRouter initialEntries={['/subjects/sub_math10/lessons/les-1']}>
          <AiChatProvider>
            <Routes>
              <Route path="/subjects/:subjectId/lessons/:lessonId" element={<LessonPage />} />
            </Routes>
          </AiChatProvider>
        </MemoryRouter>
      )

      expect(screen.getByText(/Môn học không hợp lệ/i)).toBeInTheDocument()
    })

    it('renders lesson content normally when rendered with valid Math 12 subject', () => {
      render(
        <MemoryRouter initialEntries={['/subjects/sub_math12/lessons/les-1']}>
          <AiChatProvider>
            <Routes>
              <Route path="/subjects/:subjectId/lessons/:lessonId" element={<LessonPage />} />
            </Routes>
          </AiChatProvider>
        </MemoryRouter>
      )

      expect(screen.queryByText(/Môn học không hợp lệ/i)).toBeNull()
      expect(screen.getByRole('heading', { name: 'Bài học Toán 12' })).toBeInTheDocument()
    })
  })

  describe('LessonBottomBar Fail-Closed Navigation', () => {
    it('navigates to /subjects when subject is missing and next button is clicked', () => {
      render(
        <MemoryRouter initialEntries={['/test']}>
          <Routes>
            <Route
              path="/test"
              element={
                <LessonBottomBar
                  lessonId="les-1"
                  lessonTitle="Bài 1"
                  previousLessonId="prev-1"
                  nextLessonId="next-1"
                />
              }
            />
            <Route path="/subjects" element={<LocationDisplay />} />
          </Routes>
        </MemoryRouter>
      )

      const nextBtn = screen.getByRole('button', { name: /bài tiếp/i })
      fireEvent.click(nextBtn)
      expect(screen.getByTestId('location-display').textContent).toBe('/subjects')
    })

    it('navigates to /subjects when next button is clicked on an out-of-scope subject', () => {
      render(
        <MemoryRouter initialEntries={['/test']}>
          <Routes>
            <Route
              path="/test"
              element={
                <LessonBottomBar
                  lessonId="les-1"
                  lessonTitle="Bài 1"
                  courseId="physics"
                  previousLessonId="prev-1"
                  nextLessonId="next-1"
                />
              }
            />
            <Route path="/subjects" element={<LocationDisplay />} />
          </Routes>
        </MemoryRouter>
      )

      const nextBtn = screen.getByRole('button', { name: /bài tiếp/i })
      fireEvent.click(nextBtn)
      expect(screen.getByTestId('location-display').textContent).toBe('/subjects')
    })

    it('navigates to canonical Math 12 lesson when clicked on valid Math 12 subject', () => {
      render(
        <MemoryRouter initialEntries={['/test']}>
          <Routes>
            <Route
              path="/test"
              element={
                <LessonBottomBar
                  lessonId="les-1"
                  lessonTitle="Bài 1"
                  subjectId="sub_math12"
                  previousLessonId="prev-1"
                  nextLessonId="next-1"
                />
              }
            />
            <Route path="/subjects/:subjectId/lessons/:lessonId" element={<LocationDisplay />} />
          </Routes>
        </MemoryRouter>
      )

      const nextBtn = screen.getByRole('button', { name: /bài tiếp/i })
      fireEvent.click(nextBtn)
      expect(screen.getByTestId('location-display').textContent).toBe('/subjects/sub_math12/lessons/next-1')
    })
  })
})
