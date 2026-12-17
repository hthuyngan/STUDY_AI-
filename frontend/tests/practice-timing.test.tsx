import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import PracticeTimerView from '../src/student/PracticeTimerView'
import type { PracticeSession } from '../src/student/studentApi'

vi.mock('../src/content/MathRenderer', () => ({ default: ({ content }: { content: string }) => <span>{content}</span> }))
vi.mock('../src/content/MathEditor', () => ({ default: () => <textarea aria-label="answer" /> }))

const makeSession = (overrides: Partial<PracticeSession> = {}): PracticeSession => ({
  sessionId: 'sess-timing', subjectId: 'math', mode: 'practice', questionCount: 1,
  startedAt: new Date(Date.now() - 1000).toISOString(), status: 'in_progress',
  questions: [{ id: 'q1', prompt: 'Question', options: ['A', 'B'], type: 'multiple-choice', difficulty: 'easy' }],
  savedAnswers: {}, markedQuestionIds: [], ...overrides,
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
})

describe('PracticeTimerView active timing', () => {
  it('shows the server-based countdown for timed sessions', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-17T10:00:00Z'))
    render(<PracticeTimerView session={makeSession({ mode: 'exam', expiresAt: '2026-12-17T10:01:30Z' })} answers={{}} markedQuestionIds={[]} busy={false} error="" onAnswer={() => {}} onQuestionTime={async () => {}} onToggleReview={() => {}} onSubmit={() => {}} />)
    expect(screen.getAllByText('00:01:30').length).toBeGreaterThan(0)
    await act(async () => { await vi.advanceTimersByTimeAsync(1000) })
    expect(screen.getAllByText('00:01:29').length).toBeGreaterThan(0)
  })

  it('shows elapsed time for an untimed practice session', async () => {
    vi.useFakeTimers()
    render(<PracticeTimerView session={makeSession()} answers={{}} markedQuestionIds={[]} busy={false} error="" onAnswer={() => {}} onQuestionTime={async () => {}} onToggleReview={() => {}} onSubmit={() => {}} />)
    await act(async () => { await vi.advanceTimersByTimeAsync(2000) })
    expect(screen.getAllByText('00:00:02').length).toBeGreaterThan(0)
  })

  it('pauses while hidden and resumes from the server cumulative total', async () => {
    vi.useFakeTimers()
    const onQuestionTime = vi.fn(async () => {})
    render(<PracticeTimerView session={makeSession({ questionTimeSpentMs: { q1: 12_000 } })} answers={{}} markedQuestionIds={[]} busy={false} error="" onAnswer={() => {}} onQuestionTime={onQuestionTime} onToggleReview={() => {}} onSubmit={() => {}} />)
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')); await vi.advanceTimersByTimeAsync(7000) })
    expect(onQuestionTime).not.toHaveBeenCalled()
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')); await vi.advanceTimersByTimeAsync(5000) })
    expect(onQuestionTime).toHaveBeenCalledWith('q1', 17_000)
  })

  it('flushes pending active time when the page is being left', async () => {
    vi.useFakeTimers()
    const onQuestionTime = vi.fn(async () => {})
    render(<PracticeTimerView session={makeSession()} answers={{}} markedQuestionIds={[]} busy={false} error="" onAnswer={() => {}} onQuestionTime={onQuestionTime} onToggleReview={() => {}} onSubmit={() => {}} />)

    await act(async () => { await vi.advanceTimersByTimeAsync(2000) })
    await act(async () => { window.dispatchEvent(new Event('pagehide')); await Promise.resolve() })
    expect(onQuestionTime).toHaveBeenCalledWith('q1', 2000)
  })

  it('retries a failed timing checkpoint using a cumulative total', async () => {
    vi.useFakeTimers()
    const onQuestionTime = vi.fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(undefined)
    render(<PracticeTimerView session={makeSession()} answers={{}} markedQuestionIds={[]} busy={false} error="" onAnswer={() => {}} onQuestionTime={onQuestionTime} onToggleReview={() => {}} onSubmit={() => {}} />)

    await act(async () => { await vi.advanceTimersByTimeAsync(5000) })
    expect(onQuestionTime).toHaveBeenNthCalledWith(1, 'q1', 5000)
    await act(async () => { await vi.advanceTimersByTimeAsync(1000) })
    expect(onQuestionTime).toHaveBeenNthCalledWith(2, 'q1', 6000)
  })

  it('keeps only one timing request in flight per question', async () => {
    vi.useFakeTimers()
    let rejectFirst!: (error: Error) => void
    const onQuestionTime = vi.fn()
      .mockImplementationOnce(() => new Promise<void>((_, reject) => { rejectFirst = reject }))
      .mockResolvedValue(undefined)
    render(<PracticeTimerView session={makeSession()} answers={{}} markedQuestionIds={[]} busy={false} error="" onAnswer={() => {}} onQuestionTime={onQuestionTime} onToggleReview={() => {}} onSubmit={() => {}} />)

    await act(async () => { await vi.advanceTimersByTimeAsync(12_000) })
    expect(onQuestionTime).toHaveBeenCalledTimes(1)
    const firstTotal = onQuestionTime.mock.calls[0][1]

    await act(async () => {
      rejectFirst(new Error('offline'))
      await Promise.resolve()
      await vi.advanceTimersByTimeAsync(1000)
    })
    expect(onQuestionTime).toHaveBeenCalledTimes(2)
    expect(onQuestionTime.mock.calls[1][0]).toBe('q1')
    expect(onQuestionTime.mock.calls[1][1]).toBeGreaterThan(firstTotal)
  })

  it('pauses the timer and waits for pending timing sync before submission', async () => {
    vi.useFakeTimers()
    let resolveTiming!: () => void
    const onQuestionTime = vi.fn()
      .mockImplementationOnce(() => new Promise<void>(resolve => { resolveTiming = resolve }))
      .mockResolvedValue(undefined)
    const onSubmit = vi.fn(async () => {})
    render(<PracticeTimerView session={makeSession()} answers={{}} markedQuestionIds={[]} busy={false} error="" onAnswer={() => {}} onQuestionTime={onQuestionTime} onToggleReview={() => {}} onSubmit={onSubmit} />)

    await act(async () => { await vi.advanceTimersByTimeAsync(2000) })
    await act(async () => { window.dispatchEvent(new Event('pagehide')); await Promise.resolve() })
    await act(async () => { await vi.advanceTimersByTimeAsync(1000) })
    fireEvent.click(screen.getByRole('button', { name: 'Nộp bài' }))
    await act(async () => { await vi.advanceTimersByTimeAsync(5000) })
    expect(onQuestionTime).toHaveBeenCalledTimes(1)
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getAllByText('00:00:03').length).toBeGreaterThan(0)

    await act(async () => { resolveTiming(); await Promise.resolve() })
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onQuestionTime.mock.calls[1][1]).toBeGreaterThan(onQuestionTime.mock.calls[0][1])
  })

  it('flushes the current question before navigating to the next one', async () => {
    vi.useFakeTimers()
    const onQuestionTime = vi.fn(async () => {})
    render(<PracticeTimerView session={makeSession({ questionCount: 2, questions: [
      { id: 'q1', prompt: 'Question 1', options: ['A'], type: 'multiple-choice', difficulty: 'easy' },
      { id: 'q2', prompt: 'Question 2', options: ['B'], type: 'multiple-choice', difficulty: 'easy' },
    ] })} answers={{}} markedQuestionIds={[]} busy={false} error="" onAnswer={() => {}} onQuestionTime={onQuestionTime} onToggleReview={() => {}} onSubmit={() => {}} />)

    await act(async () => { await vi.advanceTimersByTimeAsync(2000) })
    fireEvent.click(screen.getByRole('button', { name: 'Câu 2, chưa trả lời' }))
    await act(async () => { await vi.advanceTimersByTimeAsync(1000) })
    expect(screen.getByText('Question 2')).toBeTruthy()
    expect(onQuestionTime).toHaveBeenCalledWith('q1', 2000)
  })
})
