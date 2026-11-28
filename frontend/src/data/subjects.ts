import type { Subject } from '@/types'

// ============================================================
// SUBJECTS CATALOGUE — dữ liệu tĩnh, không thay đổi
// ============================================================

export const SUBJECTS: Subject[] = [
  {
    id: 'math',
    name: 'Toán học 10',
    shortName: 'Toán',
    icon: 'calculator',
    color: '#52634B',
    bgColor: '#EEF2EA',
  },
  {
    id: 'literature',
    name: 'Ngữ văn 10',
    shortName: 'Ngữ văn',
    icon: 'book-open',
    color: '#B58A40',
    bgColor: '#FFF8E7',
  },
  {
    id: 'english',
    name: 'Tiếng Anh 10',
    shortName: 'Anh văn',
    icon: 'globe',
    color: '#829478',
    bgColor: '#EEF2EA',
  },
  {
    id: 'physics',
    name: 'Vật lý 10',
    shortName: 'Vật lý',
    icon: 'zap',
    color: '#B58A40',
    bgColor: '#FFF8E7',
  },
  {
    id: 'chemistry',
    name: 'Hóa học 10',
    shortName: 'Hóa học',
    icon: 'flask-conical',
    color: '#397554',
    bgColor: '#EEF2EA',
  },
  {
    id: 'biology',
    name: 'Sinh học 10',
    shortName: 'Sinh học',
    icon: 'dna',
    color: '#397554',
    bgColor: '#EEF2EA',
  },
]

export const SUBJECT_MAP: Record<string, Subject> = Object.fromEntries(
  SUBJECTS.map((s) => [s.id, s]),
)
