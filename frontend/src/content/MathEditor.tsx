import { useEffect, useRef, useState } from 'react'
import { Check, Code2, Eye, FunctionSquare, Plus, X } from 'lucide-react'
import type { MathfieldElement } from 'mathlive'
import MathRenderer from './MathRenderer'

let mathLiveImport: Promise<typeof import('mathlive')> | null = null
const loadMathLive = () => {
  mathLiveImport ??= import('mathlive').catch(error => {
    mathLiveImport = null
    throw error
  })
  return mathLiveImport
}

type KeyboardGroup = {
  id: string
  label: string
  keys: { label: string; latex: string; title: string }[]
}

const KEYBOARD_GROUPS: KeyboardGroup[] = [
  {
    id: 'basic',
    label: 'Cơ bản',
    keys: [
      { label: 'a/b', latex: '\\frac{#0}{#1}', title: 'Phân số' },
      { label: '√x', latex: '\\sqrt{#0}', title: 'Căn bậc hai' },
      { label: 'xⁿ', latex: '#0^{#1}', title: 'Lũy thừa' },
      { label: 'xₙ', latex: '#0_{#1}', title: 'Chỉ số dưới' },
      { label: '±', latex: '\\pm', title: 'Cộng trừ' },
      { label: '×', latex: '\\times', title: 'Nhân' },
      { label: '÷', latex: '\\div', title: 'Chia' },
      { label: '≤', latex: '\\le', title: 'Nhỏ hơn hoặc bằng' },
      { label: '≥', latex: '\\ge', title: 'Lớn hơn hoặc bằng' },
      { label: '≠', latex: '\\neq', title: 'Khác' },
    ],
  },
  {
    id: 'algebra',
    label: 'Đại số',
    keys: [
      { label: 'ⁿ√x', latex: '\\sqrt[#0]{#1}', title: 'Căn bậc n' },
      { label: '|x|', latex: '\\left|#0\\right|', title: 'Giá trị tuyệt đối' },
      { label: 'logₐb', latex: '\\log_{#0}{#1}', title: 'Logarit cơ số a' },
      { label: 'ln', latex: '\\ln(#0)', title: 'Logarit tự nhiên' },
      { label: 'Hệ PT', latex: '\\begin{cases} #0 \\\\ #1 \\end{cases}', title: 'Hệ phương trình' },
      { label: '∑', latex: '\\sum_{i=1}^{n}{#0}', title: 'Tổng Sigma' },
      { label: '∏', latex: '\\prod_{i=1}^{n}{#0}', title: 'Tích' },
    ],
  },
  {
    id: 'calculus',
    label: 'Giải tích',
    keys: [
      { label: 'lim', latex: '\\lim_{x \\to #0}{#1}', title: 'Giới hạn' },
      { label: "f'(x)", latex: "f'(#0)", title: 'Đạo hàm' },
      { label: 'd/dx', latex: '\\frac{d}{dx}\\left(#0\\right)', title: 'Đạo hàm theo x' },
      { label: '∫', latex: '\\int {#0}\\,dx', title: 'Nguyên hàm' },
      { label: '∫ₐᵇ', latex: '\\int_{#0}^{#1} {#2}\\,dx', title: 'Tích phân xác định' },
      { label: '∞', latex: '\\infty', title: 'Vô cực' },
    ],
  },
  {
    id: 'trig',
    label: 'Lượng giác',
    keys: [
      { label: 'sin', latex: '\\sin(#0)', title: 'Sin' },
      { label: 'cos', latex: '\\cos(#0)', title: 'Cos' },
      { label: 'tan', latex: '\\tan(#0)', title: 'Tan' },
      { label: 'cot', latex: '\\cot(#0)', title: 'Cot' },
      { label: 'π', latex: '\\pi', title: 'Pi' },
      { label: 'α', latex: '\\alpha', title: 'Alpha' },
      { label: 'β', latex: '\\beta', title: 'Beta' },
      { label: '°', latex: '^{\\circ}', title: 'Độ' },
    ],
  },
  {
    id: 'geometry',
    label: 'Hình học',
    keys: [
      { label: '→a', latex: '\\vec{#0}', title: 'Vector' },
      { label: '→AB', latex: '\\overrightarrow{#0}', title: 'Vector AB' },
      { label: '(x;y;z)', latex: '(#0; #1; #2)', title: 'Tọa độ Oxyz' },
      { label: '⊥', latex: '\\perp', title: 'Vuông góc' },
      { label: '∥', latex: '\\parallel', title: 'Song song' },
      { label: '△', latex: '\\triangle ', title: 'Tam giác' },
      { label: '∠', latex: '\\angle ', title: 'Góc' },
    ],
  },
  {
    id: 'prob',
    label: 'Xác suất',
    keys: [
      { label: 'Cₙᵏ', latex: 'C_{#0}^{#1}', title: 'Tổ hợp' },
      { label: 'Aₙᵏ', latex: 'A_{#0}^{#1}', title: 'Chỉnh hợp' },
      { label: 'n!', latex: '#0!', title: 'Giai thừa' },
      { label: 'P(A)', latex: 'P(#0)', title: 'Xác suất' },
      { label: '∪', latex: '\\cup', title: 'Hợp' },
      { label: '∩', latex: '\\cap', title: 'Giao' },
      { label: '∈', latex: '\\in', title: 'Thuộc' },
      { label: '⊂', latex: '\\subset', title: 'Tập con' },
    ],
  },
  {
    id: 'symbols',
    label: 'Ký hiệu',
    keys: [
      { label: '∀', latex: '\\forall ', title: 'Với mọi' },
      { label: '∃', latex: '\\exists ', title: 'Tồn tại' },
      { label: '⇒', latex: '\\Rightarrow ', title: 'Suy ra' },
      { label: '⇔', latex: '\\Leftrightarrow ', title: 'Tương đương' },
      { label: 'ℝ', latex: '\\mathbb{R}', title: 'Tập số thực' },
      { label: 'ℕ', latex: '\\mathbb{N}', title: 'Tập số tự nhiên' },
      { label: 'ℤ', latex: '\\mathbb{Z}', title: 'Tập số nguyên' },
    ],
  },
]

interface MathModalState {
  open: boolean
  displayMode: boolean
  latex: string
  rangeStart: number
  rangeEnd: number
}

export function MathFormulaDialog({
  open,
  initialLatex = '',
  initialDisplayMode = false,
  onClose,
  onInsert,
}: {
  open: boolean
  initialLatex?: string
  initialDisplayMode?: boolean
  onClose: () => void
  onInsert: (wrappedLatex: string) => void
}) {
  const mathfieldRef = useRef<MathfieldElement | null>(null)
  const [activeGroup, setActiveGroup] = useState('basic')
  const [rawLatexMode, setRawLatexMode] = useState(false)
  const [mathLiveReady, setMathLiveReady] = useState(false)
  const [mathLiveLoading, setMathLiveLoading] = useState(false)
  const [mathLiveError, setMathLiveError] = useState('')
  const [mathLiveRetry, setMathLiveRetry] = useState(0)
  const [latex, setLatex] = useState(initialLatex)
  const [displayMode, setDisplayMode] = useState(initialDisplayMode)

  useEffect(() => {
    if (open) {
      setLatex(initialLatex)
      setDisplayMode(initialDisplayMode)
    }
  }, [open, initialLatex, initialDisplayMode])

  useEffect(() => {
    if (!open || rawLatexMode || mathLiveReady) return
    let active = true
    setMathLiveLoading(true)
    setMathLiveError('')
    void loadMathLive()
      .then(() => { if (active) setMathLiveReady(true) })
      .catch(() => { if (active) setMathLiveError('Không tải được trình soạn công thức. Vui lòng thử lại.') })
      .finally(() => { if (active) setMathLiveLoading(false) })
    return () => { active = false }
  }, [open, rawLatexMode, mathLiveReady, mathLiveRetry])

  useEffect(() => {
    const mf = mathfieldRef.current
    if (!mf || !open) return
    if (mf.value !== latex) mf.value = latex
  }, [open, rawLatexMode, mathLiveReady, latex])

  useEffect(() => {
    const mf = mathfieldRef.current
    if (!mf || !open) return
    const onInput = () => setLatex(mf.value)
    mf.addEventListener('input', onInput)
    return () => mf.removeEventListener('input', onInput)
  }, [open, rawLatexMode, mathLiveReady])

  if (!open) return null

  const insertKey = (snippet: string) => {
    if (rawLatexMode) {
      setLatex(prev => prev + snippet)
      return
    }
    const mf = mathfieldRef.current
    if (mf) {
      mf.executeCommand(['insert', snippet])
      mf.focus()
      setLatex(mf.value)
    }
  }

  const commit = () => {
    const trimmed = latex.trim()
    if (!trimmed) {
      onClose()
      return
    }
    onInsert(displayMode ? `$$${trimmed}$$` : `$${trimmed}$`)
    onClose()
  }

  return (
    <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-label="Trình soạn thảo công thức toán">
      <div className="cm-modal">
        <div className="cm-modal-header">
          <h2>{displayMode ? 'Soạn công thức khối riêng' : 'Soạn công thức trong dòng'}</h2>
          <button type="button" className="cm-btn cm-btn-sm" onClick={onClose} aria-label="Đóng">
            <X size={16} />
          </button>
        </div>

        <div className="cm-tabs" role="tablist">
          {KEYBOARD_GROUPS.map(g => (
            <button
              key={g.id}
              type="button"
              role="tab"
              aria-selected={activeGroup === g.id}
              className={`cm-tab ${activeGroup === g.id ? 'active' : ''}`}
              onClick={() => setActiveGroup(g.id)}
            >
              {g.label}
            </button>
          ))}
        </div>

        <div className="math-keypad">
          {KEYBOARD_GROUPS.find(g => g.id === activeGroup)?.keys.map(k => (
            <button
              key={k.title}
              type="button"
              className="cm-btn cm-btn-sm math-key"
              title={k.title}
              disabled={!rawLatexMode && !mathLiveReady}
              onClick={() => insertKey(k.latex)}
            >
              {k.label}
            </button>
          ))}
        </div>

        <div className="math-field-wrap">
          <div className="math-field-header">
            <span>Nhập trực tiếp vào từng ô công thức</span>
            <button type="button" className="cm-btn cm-btn-sm" onClick={() => setRawLatexMode(v => !v)}>
              <Code2 size={14} />
              {rawLatexMode ? 'Chế độ trực quan' : 'LaTeX nâng cao'}
            </button>
          </div>

          {rawLatexMode ? (
            <textarea
              className="cm-textarea"
              rows={3}
              value={latex}
              onChange={e => setLatex(e.target.value)}
              placeholder="Nhập mã LaTeX…"
            />
          ) : mathLiveReady ? (
            // @ts-expect-error math-field is a custom element registered by mathlive
            <math-field ref={mathfieldRef} className="mathlive-field" virtual-keyboard-mode="manual" />
          ) : mathLiveError ? (
            <div role="alert" className="cm-alert cm-alert-error">
              {mathLiveError}{' '}
              <button type="button" className="cm-btn cm-btn-sm" onClick={() => setMathLiveRetry(value => value + 1)}>
                Tải lại trình soạn
              </button>
            </div>
          ) : (
            <p role="status" className="content-inline-state">
              {mathLiveLoading ? 'Đang tải trình soạn công thức…' : 'Đang chuẩn bị trình soạn công thức…'}
            </p>
          )}
        </div>

        <div className="math-editor-preview">
          <span className="math-preview-tag">Kết quả hiển thị</span>
          <MathRenderer content={displayMode ? `$$${latex}$$` : `$${latex}$`} />
        </div>

        <div className="cm-actions" style={{ justifyContent: 'flex-end', marginTop: 14 }}>
          <button type="button" className="cm-btn" onClick={() => setDisplayMode(v => !v)}>
            {displayMode ? 'Chuyển thành trong dòng' : 'Chuyển thành khối riêng'}
          </button>
          <button type="button" className="cm-btn cm-btn-primary" onClick={commit}>
            <Check size={16} />
            Chèn công thức
          </button>
        </div>
      </div>
    </div>
  )
}

export default function MathEditor({
  value,
  onChange,
  placeholder = 'Nhập nội dung văn bản hoặc chèn công thức toán…',
  rows = 4,
  label,
}: {
  value: string
  onChange: (next: string) => void
  placeholder?: string
  rows?: number
  label?: string
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const mathfieldRef = useRef<MathfieldElement | null>(null)
  const [showPreview, setShowPreview] = useState(true)
  const [activeGroup, setActiveGroup] = useState('basic')
  const [rawLatexMode, setRawLatexMode] = useState(false)
  const [mathLiveReady, setMathLiveReady] = useState(false)
  const [mathLiveLoading, setMathLiveLoading] = useState(false)
  const [mathLiveError, setMathLiveError] = useState('')
  const [mathLiveRetry, setMathLiveRetry] = useState(0)
  const [modal, setModal] = useState<MathModalState>({
    open: false,
    displayMode: false,
    latex: '',
    rangeStart: 0,
    rangeEnd: 0,
  })

  useEffect(() => {
    if (!modal.open || rawLatexMode || mathLiveReady) return
    let active = true
    setMathLiveLoading(true)
    setMathLiveError('')
    void loadMathLive()
      .then(() => { if (active) setMathLiveReady(true) })
      .catch(() => { if (active) setMathLiveError('Không tải được trình soạn công thức. Vui lòng thử lại.') })
      .finally(() => { if (active) setMathLiveLoading(false) })
    return () => { active = false }
  }, [modal.open, rawLatexMode, mathLiveReady, mathLiveRetry])

  useEffect(() => {
    const mf = mathfieldRef.current
    if (!mf || !modal.open) return
    mf.value = modal.latex
  }, [modal.open, rawLatexMode, mathLiveReady, modal.latex])

  useEffect(() => {
    const mf = mathfieldRef.current
    if (!mf || !modal.open) return
    const onInput = () => {
      setModal(prev => ({ ...prev, latex: mf.value }))
    }
    mf.addEventListener('input', onInput)
    return () => mf.removeEventListener('input', onInput)
  }, [modal.open, rawLatexMode, mathLiveReady])

  const openInsertModal = (displayMode: boolean) => {
    const el = textareaRef.current
    const start = el?.selectionStart ?? value.length
    const end = el?.selectionEnd ?? value.length
    const selected = value.slice(start, end).trim()
    let initialLatex = selected
    if (selected.startsWith('$$') && selected.endsWith('$$')) {
      initialLatex = selected.slice(2, -2).trim()
      displayMode = true
    } else if (selected.startsWith('$') && selected.endsWith('$')) {
      initialLatex = selected.slice(1, -1).trim()
    }
    setModal({ open: true, displayMode, latex: initialLatex, rangeStart: start, rangeEnd: end })
  }

  const insertKey = (latex: string) => {
    if (rawLatexMode) {
      setModal(prev => ({ ...prev, latex: prev.latex + latex }))
      return
    }
    const mf = mathfieldRef.current
    if (mf) {
      mf.executeCommand(['insert', latex])
      mf.focus()
      setModal(prev => ({ ...prev, latex: mf.value }))
    }
  }

  const commitFormula = () => {
    const trimmed = modal.latex.trim()
    if (!trimmed) {
      setModal(prev => ({ ...prev, open: false }))
      return
    }
    const wrapped = modal.displayMode ? `$$${trimmed}$$` : `$${trimmed}$`
    const next = value.slice(0, modal.rangeStart) + wrapped + value.slice(modal.rangeEnd)
    onChange(next)
    setModal(prev => ({ ...prev, open: false }))
  }

  return (
    <div className="math-editor">
      {label && <label className="math-editor-label">{label}</label>}
      <div className="math-editor-toolbar">
        <button
          type="button"
          className="cm-btn cm-btn-sm"
          onClick={() => openInsertModal(false)}
          title="Chèn hoặc sửa công thức trong dòng ($...$)"
        >
          <FunctionSquare size={14} />
          Công thức trong dòng
        </button>
        <button
          type="button"
          className="cm-btn cm-btn-sm"
          onClick={() => openInsertModal(true)}
          title="Chèn hoặc sửa công thức khối riêng ($$...$$)"
        >
          <Plus size={14} />
          Công thức khối
        </button>
        <button
          type="button"
          className="cm-btn cm-btn-sm"
          onClick={() => setShowPreview(v => !v)}
        >
          <Eye size={14} />
          {showPreview ? 'Ẩn xem trước' : 'Xem trước'}
        </button>
      </div>

      <textarea
        ref={textareaRef}
        className="cm-textarea math-editor-textarea"
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={e => onChange(e.target.value)}
      />

      {showPreview && value.trim() && (
        <div className="math-editor-preview">
          <span className="math-preview-tag">Xem trước</span>
          <MathRenderer content={value} />
        </div>
      )}

      {modal.open && (
        <div className="cm-modal-backdrop" role="dialog" aria-modal="true" aria-label="Trình soạn thảo công thức toán">
          <div className="cm-modal">
            <div className="cm-modal-header">
              <h2>{modal.displayMode ? 'Soạn công thức khối riêng' : 'Soạn công thức trong dòng'}</h2>
              <button
                type="button"
                className="cm-btn cm-btn-sm"
                onClick={() => setModal(prev => ({ ...prev, open: false }))}
                aria-label="Đóng"
              >
                <X size={16} />
              </button>
            </div>

            <div className="cm-tabs" role="tablist">
              {KEYBOARD_GROUPS.map(g => (
                <button
                  key={g.id}
                  type="button"
                  role="tab"
                  aria-selected={activeGroup === g.id}
                  className={`cm-tab ${activeGroup === g.id ? 'active' : ''}`}
                  onClick={() => setActiveGroup(g.id)}
                >
                  {g.label}
                </button>
              ))}
            </div>

            <div className="math-keypad">
              {KEYBOARD_GROUPS.find(g => g.id === activeGroup)?.keys.map(k => (
                <button
                  key={k.title}
                  type="button"
                  className="cm-btn cm-btn-sm math-key"
                  title={k.title}
                  disabled={!rawLatexMode && !mathLiveReady}
                  onClick={() => insertKey(k.latex)}
                >
                  {k.label}
                </button>
              ))}
            </div>

            <div className="math-field-wrap">
              <div className="math-field-header">
                <span>Nhập trực tiếp vào từng ô công thức</span>
                <button
                  type="button"
                  className="cm-btn cm-btn-sm"
                  onClick={() => setRawLatexMode(v => !v)}
                >
                  <Code2 size={14} />
                  {rawLatexMode ? 'Chế độ trực quan' : 'LaTeX nâng cao'}
                </button>
              </div>

              {rawLatexMode ? (
                <textarea
                  className="cm-textarea"
                  rows={3}
                  value={modal.latex}
                  onChange={e => setModal(prev => ({ ...prev, latex: e.target.value }))}
                  placeholder="Nhập mã LaTeX…"
                />
              ) : mathLiveReady ? (
                // @ts-expect-error math-field is a custom element registered by mathlive
                <math-field
                  ref={mathfieldRef}
                  className="mathlive-field"
                  virtual-keyboard-mode="manual"
                />
              ) : mathLiveError ? <div role="alert" className="cm-alert cm-alert-error">{mathLiveError} <button type="button" className="cm-btn cm-btn-sm" onClick={() => setMathLiveRetry(value => value + 1)}>Tải lại trình soạn</button></div> : <p role="status" className="content-inline-state">{mathLiveLoading ? 'Đang tải trình soạn công thức…' : 'Đang chuẩn bị trình soạn công thức…'}</p>}
            </div>

            <div className="math-editor-preview">
              <span className="math-preview-tag">Kết quả hiển thị</span>
              <MathRenderer content={modal.displayMode ? `$$${modal.latex}$$` : `$${modal.latex}$`} />
            </div>

            <div className="cm-actions" style={{ justifyContent: 'flex-end', marginTop: 14 }}>
              <button
                type="button"
                className="cm-btn"
                onClick={() => setModal(prev => ({ ...prev, displayMode: !prev.displayMode }))}
              >
                {modal.displayMode ? 'Chuyển thành trong dòng' : 'Chuyển thành khối riêng'}
              </button>
              <button
                type="button"
                className="cm-btn cm-btn-primary"
                onClick={commitFormula}
              >
                <Check size={16} />
                Chèn công thức
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
