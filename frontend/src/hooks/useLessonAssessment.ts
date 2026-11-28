import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { AuthContext } from '@/auth/AuthContext'
import { LEARNING_STATE_CHANGED_EVENT } from '@/services/learningStateEvents'
import {
  getActiveUnfinishedAttempt,
  getLatestCompletedAttempt,
  pauseAttempt,
  recordAnswerSelection,
  resumeAttempt,
  startNewAttempt,
  startNewAttemptOnServer,
  submitAttemptWithServerValidation,
  updateAttempt,
} from '@/services/assessment.service'
import { apiClient } from '@/lib/apiClient'
import { getAccessToken } from '@/auth/authSession'
import { createLearningEvent } from '@/services/learningTracking.service'
import { knowledgeGapsService } from '@/services/knowledgeGaps.service'
import type {
  AssessmentQuestion,
  LearningAttempt,
  LessonAssessment,
} from '@/types/assessment'

export interface UseLessonAssessmentOptions {
  assessment: LessonAssessment
  totalActualSections?: number
  onAssessmentCompleted?: (scorePercent: number) => void
}

export function useLessonAssessment({
  assessment,
  totalActualSections = 5,
  onAssessmentCompleted,
}: UseLessonAssessmentOptions) {
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [activeAttempt, setActiveAttempt] = useState<LearningAttempt | null>(() =>
    getActiveUnfinishedAttempt(assessment.lessonId)
  )
  const [latestCompletedAttempt, setLatestCompletedAttempt] = useState<LearningAttempt | null>(
    () => getLatestCompletedAttempt(assessment.lessonId)
  )

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [showPauseConfirm, setShowPauseConfirm] = useState(false)
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false)
  const [showResultView, setShowResultView] = useState(false)

  // Question & Session Timing
  const questionStartTimeRef = useRef<number>(0)
  const sessionStartTimeRef = useRef<number>(0)
  const isHiddenRef = useRef<boolean>(false)
  const submittingRef = useRef<boolean>(false)

  const questions = assessment.questions
  const currentQuestion: AssessmentQuestion | undefined = questions[currentQuestionIndex]

  // Reactive auth user identity
  const auth = useContext(AuthContext)
  const currentUserId = auth?.user?.id

  const refreshAttempts = useCallback(() => {
    const targetLessonId = assessment.lessonId || ''
    if (!targetLessonId) return
    const unfinished = getActiveUnfinishedAttempt(targetLessonId)
    setActiveAttempt(unfinished)
    setLatestCompletedAttempt(getLatestCompletedAttempt(targetLessonId))
  }, [assessment.lessonId])

  // Sync state on lessonId change or auth user change
  const [trackedLessonId, setTrackedLessonId] = useState(assessment.lessonId)
  if (trackedLessonId !== assessment.lessonId) {
    setTrackedLessonId(assessment.lessonId)
    refreshAttempts()
  }

  useEffect(() => {
    refreshAttempts()
    if (!assessment.lessonId || !getAccessToken()) return
    let active = true
    apiClient
      .get<Array<{
        id: string
        userId: string
        assessmentId: string
        lessonId: string
        subjectId: string
        attemptNumber: number
        startedAt: string
        lastActivityAt: string
        completedAt?: string
        completionStatus: 'not-attempted' | 'incomplete' | 'completed'
        successStatus: 'unknown' | 'passed' | 'failed'
        scoreRaw?: number
        scoreMin: number
        scoreMax: number
        scoreScaled?: number
        sessionTimeMs: number
        isFinalized?: boolean
      }>>(`/api/v1/me/assessment-attempts?lessonId=${encodeURIComponent(assessment.lessonId)}`)
      .then((serverAttempts) => {
        if (!active || !Array.isArray(serverAttempts)) return
        const completed = serverAttempts.find((a) => a.isFinalized || a.completionStatus === 'completed')
        if (completed) {
          setLatestCompletedAttempt({
            id: completed.id,
            learnerId: completed.userId,
            subjectId: completed.subjectId,
            chapterId: 'c1',
            lessonId: completed.lessonId,
            assessmentId: completed.assessmentId,
            attemptNumber: completed.attemptNumber || 1,
            startedAt: completed.startedAt,
            lastActivityAt: completed.lastActivityAt,
            completedAt: completed.completedAt,
            status: 'completed',
            progressMeasure: 1,
            completionStatus: 'completed',
            successStatus: completed.successStatus || 'unknown',
            scoreRaw: completed.scoreRaw ?? 0,
            scoreMin: completed.scoreMin ?? 0,
            scoreMax: completed.scoreMax ?? 1,
            scoreScaled: completed.scoreScaled ?? 0,
            sessionTimeMs: completed.sessionTimeMs ?? 0,
            currentQuestionId: '',
            responses: {},
            events: [],
          })
        }
      })
      .catch(() => {
        /* ignore network errors during background hydration */
      })
    return () => {
      active = false
    }
  }, [refreshAttempts, currentUserId, assessment.lessonId])

  // Re-sync on global learning state changes (e.g. background sync or save events)
  useEffect(() => {
    if (typeof window === 'undefined') return
    const handleStateChange = () => {
      refreshAttempts()
    }
    window.addEventListener(LEARNING_STATE_CHANGED_EVENT, handleStateChange)
    return () => {
      window.removeEventListener(LEARNING_STATE_CHANGED_EVENT, handleStateChange)
    }
  }, [refreshAttempts])

  // Accumulate time spent on current question
  const flushCurrentQuestionTime = useCallback(() => {
    if (!activeAttempt || !currentQuestion) return 0
    const now = Date.now()
    const elapsed =
      questionStartTimeRef.current === 0
        ? 0
        : Math.max(0, now - questionStartTimeRef.current)
    questionStartTimeRef.current = now
    return elapsed
  }, [activeAttempt, currentQuestion])

  // Start new attempt or resume
  const handleStartAttempt = useCallback(async () => {
    const unfinished = getActiveUnfinishedAttempt(assessment.lessonId)
    let currentAtt: LearningAttempt
    try {
      if (unfinished) {
        const resumed = resumeAttempt(unfinished)
        currentAtt = resumed
        setActiveAttempt(resumed)
        const qIdx = questions.findIndex((q) => q.id === resumed.currentQuestionId)
        setCurrentQuestionIndex(qIdx >= 0 ? qIdx : 0)
      } else {
        const brandNew = getAccessToken()
          ? await startNewAttemptOnServer(assessment)
          : startNewAttempt(assessment)
        currentAtt = brandNew
        setActiveAttempt(brandNew)
        setCurrentQuestionIndex(0)
      }
    } catch (err: unknown) {
      const msg = (err as { detail?: string; message?: string })?.detail || (err instanceof Error ? err.message : 'Không thể khởi tạo phiên làm bài.')
      alert(msg)
      return
    }

    createLearningEvent({
      attemptId: currentAtt.id,
      lessonId: assessment.lessonId,
      subjectId: assessment.subjectId,
      type: 'assessment_opened',
      payload: { mode: unfinished ? 'resume' : 'new' },
    })

    setShowResultView(false)
    setShowPauseConfirm(false)
    setShowSubmitConfirm(false)
    sessionStartTimeRef.current = Date.now()
    questionStartTimeRef.current = Date.now()
    setIsModalOpen(true)
  }, [assessment, questions])

  // Start brand new attempt explicitly (retry)
  const handleRestartAttempt = useCallback(async () => {
    let brandNew: LearningAttempt
    try {
      brandNew = getAccessToken()
        ? await startNewAttemptOnServer(assessment)
        : startNewAttempt(assessment)
    } catch (err: unknown) {
      const msg = (err as { detail?: string; message?: string })?.detail || (err instanceof Error ? err.message : 'Không thể bắt đầu lượt làm bài mới.')
      alert(msg)
      return
    }
    setActiveAttempt(brandNew)
    setCurrentQuestionIndex(0)

    createLearningEvent({
      attemptId: brandNew.id,
      lessonId: assessment.lessonId,
      subjectId: assessment.subjectId,
      type: 'assessment_opened',
      payload: { mode: 'retry' },
    })

    setShowResultView(false)
    setShowPauseConfirm(false)
    setShowSubmitConfirm(false)
    sessionStartTimeRef.current = Date.now()
    questionStartTimeRef.current = Date.now()
    setIsModalOpen(true)
  }, [assessment])

  // View latest result
  const handleViewLatestResult = useCallback(() => {
    const latest = getLatestCompletedAttempt(assessment.lessonId)
    if (latest) {
      createLearningEvent({
        attemptId: latest.id,
        lessonId: assessment.lessonId,
        subjectId: assessment.subjectId,
        type: 'assessment_opened',
        payload: { mode: 'view_result' },
      })
      setActiveAttempt(latest)
      setShowResultView(true)
      setIsModalOpen(true)
    }
  }, [assessment.lessonId, assessment.subjectId])

  // Navigate to question
  const goToQuestion = useCallback(
    (index: number) => {
      if (index < 0 || index >= questions.length || !activeAttempt) return
      const elapsed = flushCurrentQuestionTime()

      const targetQ = questions[index]
      const viewEvent = createLearningEvent({
        attemptId: activeAttempt.id,
        lessonId: assessment.lessonId,
        subjectId: assessment.subjectId,
        type: 'question_viewed',
        payload: {
          fromQuestionId: currentQuestion?.id,
          toQuestionId: targetQ.id,
          questionIndex: index,
          timeSpentOnPrevMs: elapsed,
        },
      })

      const updated = {
        ...activeAttempt,
        currentQuestionId: targetQ.id,
        events: [...activeAttempt.events, viewEvent],
      }
      setActiveAttempt(updated)
      updateAttempt(updated)
      setCurrentQuestionIndex(index)
      questionStartTimeRef.current = Date.now()
    },
    [activeAttempt, assessment.lessonId, assessment.subjectId, currentQuestion?.id, flushCurrentQuestionTime, questions]
  )

  const nextQuestion = useCallback(() => {
    if (currentQuestionIndex < questions.length - 1) {
      goToQuestion(currentQuestionIndex + 1)
    }
  }, [currentQuestionIndex, goToQuestion, questions.length])

  const previousQuestion = useCallback(() => {
    if (currentQuestionIndex > 0) {
      goToQuestion(currentQuestionIndex - 1)
    }
  }, [currentQuestionIndex, goToQuestion])

  // Select Option with Autosave
  const selectOption = useCallback(
    (optionId: string) => {
      if (!activeAttempt || !currentQuestion || activeAttempt.status === 'completed') return
      const elapsed = flushCurrentQuestionTime()
      const updated = recordAnswerSelection(
        activeAttempt,
        currentQuestion.id,
        optionId,
        elapsed
      )
      setActiveAttempt(updated)
      questionStartTimeRef.current = Date.now()
    },
    [activeAttempt, currentQuestion, flushCurrentQuestionTime]
  )

  // Pause Attempt
  const confirmPause = useCallback(() => {
    if (!activeAttempt) return
    const elapsedSession = Math.max(0, Date.now() - sessionStartTimeRef.current)
    const updated = pauseAttempt(activeAttempt, elapsedSession)
    setActiveAttempt(updated)
    setShowPauseConfirm(false)
    setIsModalOpen(false)
  }, [activeAttempt])

  // Submit Attempt with Server-Side Finalize
  const confirmSubmit = useCallback(async () => {
    if (!activeAttempt || submittingRef.current) return
    submittingRef.current = true
    const elapsedSession = Math.max(0, Date.now() - sessionStartTimeRef.current)
    try {
      const { attempt: submitted, scorePercentage } = await submitAttemptWithServerValidation(
        activeAttempt,
        questions,
        assessment.passingScorePercent,
        elapsedSession,
        totalActualSections
      )
      setActiveAttempt(submitted)
      setLatestCompletedAttempt(submitted)
      knowledgeGapsService.recordGapsFromAssessmentAttempt(submitted, questions, assessment.title)
      setShowSubmitConfirm(false)
      setShowResultView(true)
      onAssessmentCompleted?.(scorePercentage)
    } catch (err: unknown) {
      setShowSubmitConfirm(false)
      const apiErr = err as { status?: number; detail?: string; message?: string }
      const msg = apiErr?.detail || (err instanceof Error ? err.message : 'Lỗi kết nối máy chủ khi nộp bài.')
      if (apiErr?.status === 409) {
        alert(`Xung đột phiên làm bài (409): ${msg}. Hệ thống sẽ giữ bài làm hiện tại; vui lòng tải lại bài học hoặc bắt đầu lượt mới nếu đề thi đã thay đổi.`)
      } else {
        alert(`Nộp bài không thành công: ${msg}. Bài làm của bạn đã được bảo lưu an toàn. Vui lòng thử lại.`)
      }
    } finally {
      submittingRef.current = false
    }
  }, [
    activeAttempt,
    assessment.passingScorePercent,
    assessment.title,
    onAssessmentCompleted,
    questions,
    totalActualSections,
  ])

  // Close modal after viewing result
  const closeModal = useCallback(() => {
    setIsModalOpen(false)
    setShowResultView(false)
    setShowPauseConfirm(false)
    setShowSubmitConfirm(false)
  }, [])

  // Visibility and BeforeUnload Listeners
  useEffect(() => {
    if (!isModalOpen || !activeAttempt || activeAttempt.status === 'completed') return

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = 'Bạn đang làm bài tập thu hoạch. Tiến độ chưa nộp sẽ được lưu tạm thời.'
      return e.returnValue
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        isHiddenRef.current = true
        const elapsed = flushCurrentQuestionTime()
        const blurEvent = createLearningEvent({
          attemptId: activeAttempt.id,
          lessonId: assessment.lessonId,
          subjectId: assessment.subjectId,
          type: 'window_blurred',
          payload: {
            timeSpentOnQuestionMs: elapsed,
          },
        })
        const updated = {
          ...activeAttempt,
          events: [...activeAttempt.events, blurEvent],
        }
        setActiveAttempt(updated)
        updateAttempt(updated)
      } else {
        isHiddenRef.current = false
        questionStartTimeRef.current = Date.now()
        const focusEvent = createLearningEvent({
          attemptId: activeAttempt.id,
          lessonId: assessment.lessonId,
          subjectId: assessment.subjectId,
          type: 'window_focused',
        })
        const updated = {
          ...activeAttempt,
          events: [...activeAttempt.events, focusEvent],
        }
        setActiveAttempt(updated)
        updateAttempt(updated)
      }
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [
    activeAttempt,
    assessment.lessonId,
    assessment.subjectId,
    flushCurrentQuestionTime,
    isModalOpen,
  ])

  // Calculate answered count
  const answeredCount = activeAttempt ? Object.keys(activeAttempt.responses).length : 0
  const isAllAnswered = questions.length > 0 && answeredCount >= questions.length
  const hasUnfinishedAttempt = activeAttempt?.status === 'in-progress'

  return {
    isModalOpen,
    activeAttempt,
    latestCompletedAttempt,
    currentQuestionIndex,
    currentQuestion,
    questions,
    answeredCount,
    isAllAnswered,
    hasUnfinishedAttempt,
    showPauseConfirm,
    showSubmitConfirm,
    showResultView,
    setShowPauseConfirm,
    setShowSubmitConfirm,
    handleStartAttempt,
    handleRestartAttempt,
    handleViewLatestResult,
    goToQuestion,
    nextQuestion,
    previousQuestion,
    selectOption,
    confirmPause,
    confirmSubmit,
    closeModal,
  }
}
