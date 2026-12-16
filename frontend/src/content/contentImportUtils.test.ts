import { describe, expect, it } from 'vitest'
import { zipSync, strToU8 } from 'fflate'
import { parseImportCsv, parseImportFile } from './contentImportUtils'

describe('content import file parsing', () => {
  it('parses quoted CSV cells, semicolon delimiters, and preserves LaTeX', () => {
    const rows = parseImportCsv('\uFEFFblockType;content;title\r\nformula;"\\frac{a,b}{c}";"Nghiệm, ví dụ"\r\ntext;"Dòng một\ndòng hai";Nội dung')

    expect(rows).toEqual([
      { blocktype: 'formula', content: '\\frac{a,b}{c}', title: 'Nghiệm, ví dụ' },
      { blocktype: 'text', content: 'Dòng một\ndòng hai', title: 'Nội dung' },
    ])
  })

  it('rejects CSV with an unclosed quoted cell', () => {
    expect(() => parseImportCsv('prompt,answer\n"unfinished,answer')).toThrow('chưa được đóng')
  })

  it('reads the first XLSX sheet, including shared and inline strings', async () => {
    const archive = zipSync({
      'xl/workbook.xml': strToU8('<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Import" r:id="rId1"/></sheets></workbook>'),
      'xl/_rels/workbook.xml.rels': strToU8('<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>'),
      'xl/sharedStrings.xml': strToU8('<sst><si><t>prompt</t></si><si><t>correctAnswer</t></si><si><t>\\frac{x}{2}</t></si><si><t>A</t></si></sst>'),
      'xl/worksheets/sheet1.xml': strToU8('<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="inlineStr"><is><t>optionA</t></is></c><c r="C1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2" t="inlineStr"><is><t>2</t></is></c><c r="C2" t="s"><v>3</v></c></row></sheetData></worksheet>'),
    })
    const file = new File([archive], 'questions.xlsx')

    await expect(parseImportFile(file)).resolves.toEqual([
      { prompt: '\\frac{x}{2}', optiona: '2', correctanswer: 'A' },
    ])
  })

  it('rejects unsupported files and files over the size limit', async () => {
    await expect(parseImportFile(new File(['content'], 'questions.xls'))).rejects.toThrow('.csv và .xlsx')
    const oversized = new File(['x'], 'questions.csv')
    Object.defineProperty(oversized, 'size', { value: 10 * 1024 * 1024 + 1 })
    await expect(parseImportFile(oversized)).rejects.toThrow('10 MB')
  })
})
