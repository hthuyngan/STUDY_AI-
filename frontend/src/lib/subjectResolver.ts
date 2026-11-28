export interface ResolveSubjectOptions {
  subjectId?: string | null
  grade?: string | null
  lessonId?: string | null
  chapterId?: string | null
}

export interface SubjectResolutionResult {
  success: boolean
  subjectId: string | null
  grade: '12' | null
  subjectName?: string
  error?: string
}

export function normalizeGrade(grade?: string | null): '12' | null {
  if (!grade) return null
  const cleaned = String(grade).trim().toLowerCase()
  if (cleaned.includes('12')) return '12'
  return null
}

export function getCanonicalSubjectIdForGrade(_grade?: '12' | string): string {
  return 'sub_math12'
}

export function getSubjectName(subjectId?: string | null): string {
  if (!subjectId) return ''
  const trimmed = subjectId.trim()
  const lower = trimmed.toLowerCase()
  if (
    lower === 'sub_math12' ||
    lower === 'math12' ||
    lower === 'math-12' ||
    lower === 'toan12' ||
    lower === 'toan-12' ||
    lower === 'toan_12' ||
    lower === 'sub_math' ||
    lower === 'math'
  ) {
    return 'Toán học 12'
  }
  return trimmed
}

/**
 * Resolves a subject ID following strict Math 12 GDPT 2018 scope:
 * 1. Explicit valid Math 12 subject ID (sub_math12, MATH12, math-12, etc.)
 * 2. User's normalized grade (12 -> sub_math12)
 * 3. Returns null for out-of-scope subjects/grades (NEVER resolves 10/11 or non-Math 12)
 */
export function resolveSubjectId(options: ResolveSubjectOptions): string | null {
  if (options.subjectId && typeof options.subjectId === 'string' && options.subjectId.trim() !== '') {
    const s = options.subjectId.trim()
    const lower = s.toLowerCase()
    if (
      lower.includes('10') ||
      lower.includes('11') ||
      lower.includes('phys') ||
      lower.includes('chem') ||
      lower.includes('bio') ||
      lower.includes('eng') ||
      lower.includes('lit') ||
      lower.includes('hist') ||
      lower.includes('geo') ||
      lower.includes('civic')
    ) {
      return null
    }

    if (
      lower === 'sub_math12' ||
      lower === 'math12' ||
      lower === 'math-12' ||
      lower === 'toan12' ||
      lower === 'toan-12' ||
      lower === 'toan_12' ||
      lower === 'sub_math' ||
      lower === 'math'
    ) {
      return 'sub_math12'
    }

    return null
  }

  const normGrade = normalizeGrade(options.grade)
  if (normGrade === '12') {
    return 'sub_math12'
  }

  return null
}

/**
 * Detailed resolution result with explicit success/failure indicator and message.
 */
export function resolveSubject(options: ResolveSubjectOptions): SubjectResolutionResult {
  if (options.subjectId && typeof options.subjectId === 'string' && options.subjectId.trim() !== '') {
    const s = options.subjectId.trim()
    const lower = s.toLowerCase()
    if (
      lower.includes('10') ||
      lower.includes('11') ||
      lower.includes('phys') ||
      lower.includes('chem') ||
      lower.includes('bio') ||
      lower.includes('eng') ||
      lower.includes('lit') ||
      lower.includes('hist') ||
      lower.includes('geo') ||
      lower.includes('civic')
    ) {
      return {
        success: false,
        subjectId: null,
        grade: null,
        error: `Môn học '${s}' nằm ngoài phạm vi hỗ trợ (hệ thống chỉ hỗ trợ môn Toán lớp 12 GDPT 2018).`,
      }
    }

    if (
      lower === 'sub_math12' ||
      lower === 'math12' ||
      lower === 'math-12' ||
      lower === 'toan12' ||
      lower === 'toan-12' ||
      lower === 'toan_12' ||
      lower === 'sub_math' ||
      lower === 'math'
    ) {
      return {
        success: true,
        subjectId: 'sub_math12',
        grade: '12',
        subjectName: 'Toán học 12',
      }
    }

    return {
      success: false,
      subjectId: null,
      grade: null,
      error: `Không tìm thấy môn học với mã '${s}'.`,
    }
  }

  if (options.grade && typeof options.grade === 'string') {
    const trimmedGrade = options.grade.trim()
    if (trimmedGrade.includes('10') || trimmedGrade.includes('11')) {
      return {
        success: false,
        subjectId: null,
        grade: null,
        error: `Khối lớp '${trimmedGrade}' nằm ngoài phạm vi hỗ trợ (hệ thống chỉ hỗ trợ môn Toán lớp 12 GDPT 2018).`,
      }
    }
  }

  const normGrade = normalizeGrade(options.grade)
  if (normGrade === '12') {
    return {
      success: true,
      subjectId: 'sub_math12',
      grade: '12',
      subjectName: 'Toán học 12',
    }
  }

  return {
    success: false,
    subjectId: null,
    grade: null,
    error: 'Không thể xác định môn học từ yêu cầu hoặc khối lớp của người dùng.',
  }
}
