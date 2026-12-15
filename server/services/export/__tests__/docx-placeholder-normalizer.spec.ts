import PizZip from 'pizzip'
import { describe, expect, it } from 'vitest'

import {
  normalizeDocxPlaceholderMarkup,
  normalizeXmlPlaceholderMarkup,
} from '../docx-placeholder-normalizer'
import { scanDocxPlaceholders } from '../docx-placeholder-scanner'
import { generateDocxFromTemplate } from '../docx-generator'

describe('normalizeXmlPlaceholderMarkup', () => {
  it('joins placeholders split across Word runs while preserving surrounding XML', () => {
    const xml = '<w:p><w:r><w:t>{{candidate.</w:t></w:r><w:r><w:t>name}}</w:t></w:r></w:p>'

    expect(normalizeXmlPlaceholderMarkup(xml)).toBe(
      '<w:p><w:r><w:t>{{candidate.name}}</w:t></w:r></w:p>',
    )
  })

  it('preserves plain placeholders and existing escaped XML text', () => {
    const xml = '<w:t>{{candidate_name}} &amp; {{other_field}} &lt;literal&gt;</w:t>'
    expect(normalizeXmlPlaceholderMarkup(xml)).toBe(xml)
    expect(normalizeXmlPlaceholderMarkup('{{a&lt;b</w:t><w:t>c}}')).toBe('{{a&lt;bc}}')
  })

  it.each([
    '{{<script}}',
    '{{<>script}}',
    '{{<script</w:t><w:t>alert(1)}}',
    '{{candidate</w:t><w:t>name>}}',
    '{{candidate<}}',
    '{{candidate>}}',
    '{{<scrip<script>alert(1)</script>t>}}',
  ])('escapes leftover angle brackets in malformed placeholder %j', (fragment) => {
    const normalized = normalizeXmlPlaceholderMarkup(fragment)

    expect(normalized).not.toMatch(/[<>]/)
    expect(normalizeXmlPlaceholderMarkup(normalized)).toBe(normalized)
  })

  it('encodes unmatched delimiters instead of leaving executable markup', () => {
    expect(normalizeXmlPlaceholderMarkup('{{<script}}')).toBe('{{&lt;script}}')
    expect(normalizeXmlPlaceholderMarkup('{{<>script}}')).toBe('{{&lt;&gt;script}}')
    expect(normalizeXmlPlaceholderMarkup('{{candidate</w:t><w:t>name>}}')).toBe(
      '{{candidatename&gt;}}',
    )
  })
})

describe('normalizeDocxPlaceholderMarkup', () => {
  it('normalizes document, header and footer XML while leaving unrelated ZIP entries intact', () => {
    const zip = new PizZip()
    const fragmented = '<w:t>{{candidate_</w:t><w:t>name}}</w:t>'
    const normalized = '<w:t>{{candidate_name}}</w:t>'
    const supportedFiles = ['word/document.xml', 'word/header1.xml', 'word/footer2.xml']

    for (const fileName of supportedFiles) zip.file(fileName, fragmented)
    zip.file('word/styles.xml', fragmented)
    zip.file('custom.xml', fragmented)

    expect(normalizeDocxPlaceholderMarkup(zip)).toBe(zip)
    for (const fileName of supportedFiles) expect(zip.file(fileName)?.asText()).toBe(normalized)
    expect(zip.file('word/styles.xml')?.asText()).toBe(fragmented)
    expect(zip.file('custom.xml')?.asText()).toBe(fragmented)
  })

  it('keeps the scanner compatible with fragmented placeholders and rejects malformed field names', () => {
    const zip = new PizZip()
    zip.file('word/document.xml', '<w:t>{{candidate.</w:t><w:t>name}} {{<script}}</w:t>')
    zip.file('word/header1.xml', '<w:t>{{employee_</w:t><w:t>code}}</w:t>')
    zip.file('word/footer1.xml', '<w:t>{{candidate.name}}</w:t>')

    expect(scanDocxPlaceholders(zip.generate({ type: 'nodebuffer' }))).toEqual([
      'candidate.name',
      'employee_code',
    ])
  })

  it('renders a fragmented placeholder and escapes untrusted payload values in the generated DOCX', () => {
    const zip = new PizZip()
    zip.file(
      '[Content_Types].xml',
      `<?xml version="1.0" encoding="UTF-8"?>
      <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
        <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
        <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
      </Types>`,
    )
    zip.file(
      '_rels/.rels',
      `<?xml version="1.0" encoding="UTF-8"?>
      <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
        <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
      </Relationships>`,
    )
    zip.file(
      'word/document.xml',
      `<?xml version="1.0" encoding="UTF-8"?>
      <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:body><w:p><w:r><w:t>{{candidate_</w:t></w:r><w:r><w:t>name}}</w:t></w:r></w:p></w:body>
      </w:document>`,
    )

    const generated = generateDocxFromTemplate(zip.generate({ type: 'nodebuffer' }), {
      candidate_name: '<script>alert(1)</script> & Candidate',
    })
    const xml = new PizZip(generated).file('word/document.xml')!.asText()

    expect(xml).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; Candidate')
    expect(xml).not.toContain('<script>')
    expect(xml).not.toContain('{{candidate_')
  })
})
