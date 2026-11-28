import { describe, expect, it } from 'vitest'
import {
  getCanonicalSubjectIdForGrade,
  getSubjectName,
  normalizeGrade,
  resolveSubject,
  resolveSubjectId,
} from './subjectResolver'

describe('subjectResolver', () => {
  describe('normalizeGrade', () => {
    it('normalizes grade 12 variants only', () => {
      expect(normalizeGrade('12')).toBe('12')
      expect(normalizeGrade('Lớp 12')).toBe('12')
      expect(normalizeGrade('Toán 12')).toBe('12')
      expect(normalizeGrade('grade 12')).toBe('12')
    })

    it('returns null for out-of-scope grade 10 and 11', () => {
      expect(normalizeGrade('10')).toBeNull()
      expect(normalizeGrade('Lớp 10')).toBeNull()
      expect(normalizeGrade('Toán 10')).toBeNull()
      expect(normalizeGrade('11')).toBeNull()
      expect(normalizeGrade('Lớp 11')).toBeNull()
    })

    it('returns null for unknown or empty input', () => {
      expect(normalizeGrade('')).toBeNull()
      expect(normalizeGrade(null)).toBeNull()
      expect(normalizeGrade(undefined)).toBeNull()
      expect(normalizeGrade('unknown')).toBeNull()
    })
  })

  describe('resolveSubjectId', () => {
    it('resolves explicit valid Math 12 subjectId', () => {
      expect(resolveSubjectId({ subjectId: 'sub_math12' })).toBe('sub_math12')
      expect(resolveSubjectId({ subjectId: 'MATH12' })).toBe('sub_math12')
    })

    it('rejects explicit out-of-scope subjects (Math 10, Math 11, etc.)', () => {
      expect(resolveSubjectId({ subjectId: 'sub_math10', grade: '12' })).toBeNull()
      expect(resolveSubjectId({ subjectId: 'sub_math11' })).toBeNull()
      expect(resolveSubjectId({ subjectId: 'sub_phys12' })).toBeNull()
    })

    it('resolves from user Grade 12 when subjectId is not provided', () => {
      expect(resolveSubjectId({ grade: '12' })).toBe('sub_math12')
      expect(resolveSubjectId({ grade: 'Lớp 12' })).toBe('sub_math12')
    })

    it('rejects out-of-scope user grade (10, 11)', () => {
      expect(resolveSubjectId({ grade: '10' })).toBeNull()
      expect(resolveSubjectId({ grade: 'Lớp 11' })).toBeNull()
    })

    it('returns null and does NOT fallback to sub_math12 when unresolved', () => {
      expect(resolveSubjectId({})).toBeNull()
      expect(resolveSubjectId({ grade: null })).toBeNull()
      expect(resolveSubjectId({ grade: 'abc' })).toBeNull()
    })
  })

  describe('resolveSubject', () => {
    it('returns success: false when subject cannot be resolved', () => {
      const res = resolveSubject({})
      expect(res.success).toBe(false)
      expect(res.subjectId).toBeNull()
      expect(res.error).toBeDefined()
    })

    it('returns success: true with grade and name for valid Grade 12', () => {
      const res = resolveSubject({ grade: '12' })
      expect(res.success).toBe(true)
      expect(res.subjectId).toBe('sub_math12')
      expect(res.grade).toBe('12')
      expect(res.subjectName).toBe('Toán học 12')
    })

    it('returns success: false with clear out-of-scope error for Grade 10 or 11', () => {
      const res10 = resolveSubject({ grade: '10' })
      expect(res10.success).toBe(false)
      expect(res10.subjectId).toBeNull()
      expect(res10.error).toContain('phạm vi hỗ trợ')

      const res11 = resolveSubject({ subjectId: 'sub_math11' })
      expect(res11.success).toBe(false)
      expect(res11.subjectId).toBeNull()
      expect(res11.error).toContain('phạm vi hỗ trợ')
    })
  })

  describe('helpers', () => {
    it('returns canonical subject IDs for Math 12', () => {
      expect(getCanonicalSubjectIdForGrade('12')).toBe('sub_math12')
    })

    it('returns friendly subject name for Math 12', () => {
      expect(getSubjectName('sub_math12')).toBe('Toán học 12')
      expect(getSubjectName('MATH12')).toBe('Toán học 12')
    })
  })
})
