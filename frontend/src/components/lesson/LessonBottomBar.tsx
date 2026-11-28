import { Award, ChevronLeft, ChevronRight, FileText } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { resolveSubjectId } from '@/lib/subjectResolver'
import './LessonBottomBar.css'

export interface LessonBottomBarProps {
  lessonId: string
  lessonTitle: string
  courseId?: string
  subjectId?: string
  previousLessonId?: string
  nextLessonId?: string
  isCompleted?: boolean
  isAssessmentCompleted?: boolean
  onOpenAssessment?: () => void
  onOpenNotes?: () => void
  notesCount?: number
}

export function LessonBottomBar({
  courseId,
  subjectId,
  lessonId: _lessonId,
  lessonTitle: _lessonTitle,
  previousLessonId,
  nextLessonId,
  isAssessmentCompleted,
  onOpenAssessment,
  onOpenNotes,
  notesCount = 0,
}: LessonBottomBarProps) {
  const navigate = useNavigate()

  const rawSubject = subjectId || courseId
  const activeSubjectId = rawSubject ? resolveSubjectId({ subjectId: rawSubject }) : null

  const handleLessonNavigate = (targetLessonId: string) => {
    if (!activeSubjectId) {
      navigate('/subjects')
      return
    }
    navigate(`/subjects/${activeSubjectId}/lessons/${targetLessonId}`)
  }

  return (
    <div className="lesson-bottom-bar" role="toolbar" aria-label="Điều hướng bài học">
      {/* LEFT: Bài trước */}
      <div className="bottom-bar-left">
        {previousLessonId ? (
          <Button
            variant="outline"
            icon={ChevronLeft}
            onClick={() => handleLessonNavigate(previousLessonId)}
          >
            Bài trước
          </Button>
        ) : (
          <div />
        )}
      </div>

      {/* CENTER: Ghi chú */}
      <div className="bottom-bar-center">
        {onOpenNotes && (
          <Button
            variant="outline"
            icon={FileText}
            onClick={onOpenNotes}
            className="notes-bottom-btn"
          >
            Ghi chú {notesCount > 0 ? `(${notesCount})` : ''}
          </Button>
        )}
      </div>

      {/* RIGHT: Primary CTA (Làm bài tập thu hoạch) & Bài tiếp */}
      <div className="bottom-bar-right">
        {onOpenAssessment && (
          <Button
            variant={isAssessmentCompleted ? 'outline' : 'primary'}
            icon={Award}
            onClick={onOpenAssessment}
            className="assessment-primary-cta"
          >
            {isAssessmentCompleted ? 'Bài tập thu hoạch' : 'Làm bài tập thu hoạch'}
          </Button>
        )}

        {nextLessonId && (
          <Button
            variant="outline"
            onClick={() => handleLessonNavigate(nextLessonId)}
          >
            <span>Bài tiếp</span>
            <ChevronRight size={16} aria-hidden />
          </Button>
        )}
      </div>
    </div>
  )
}
