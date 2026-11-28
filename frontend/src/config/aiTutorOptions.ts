import type { SuggestedPrompt } from '@/types/aiTutor'

export interface SubjectOption {
  id: string
  name: string
}

export const SUBJECT_OPTIONS: SubjectOption[] = [
  { id: 'all', name: 'Toán 12 (Mặc định)' },
  { id: 'toan-12', name: 'Toán 12' },
]

export const SUGGESTED_PROMPTS: (SuggestedPrompt & { subjectLabel?: string })[] = [
  {
    id: 'giai-thich-toan-12',
    title: 'Đạo hàm & Cực trị hàm số',
    subject: 'toan-12',
    subjectLabel: 'Toán 12',
    prompt: "Giải thích cho mình vì sao đạo hàm f'(x) = 0 tại các điểm cực trị của hàm số khả vi?",
    icon: '∑',
  },
  {
    id: 'vecto-khong-gian-12',
    title: 'Vectơ & Tọa độ Oxyz',
    subject: 'toan-12',
    subjectLabel: 'Toán 12',
    prompt: 'Hướng dẫn cách tính góc và khoảng cách trong không gian sử dụng phương pháp tọa độ Oxyz.',
    icon: '∑',
  },
  {
    id: 'tich-phan-12',
    title: 'Nguyên hàm & Tích phân',
    subject: 'toan-12',
    subjectLabel: 'Toán 12',
    prompt: 'Cách phân biệt khi nào dùng phương pháp đổi biến số và khi nào dùng tích phân từng phần?',
    icon: '∑',
  },
  {
    id: 'xac-suat-12',
    title: 'Xác suất có điều kiện',
    subject: 'toan-12',
    subjectLabel: 'Toán 12',
    prompt: 'Hướng dẫn phương pháp tư duy và các bước giải dạng bài xác suất có điều kiện và công thức Bayes.',
    icon: '∑',
  },
]
