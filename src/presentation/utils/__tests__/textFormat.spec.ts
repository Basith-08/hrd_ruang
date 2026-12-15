import { describe, expect, it } from 'vitest'

import { stripLeadingNumberCode } from '../textFormat'

describe('stripLeadingNumberCode', () => {
  it.each(['.', ')', ':', '-', ''])('removes the supported separator %j', (separator) => {
    expect(stripLeadingNumberCode(`  123 ${separator} Manager  `)).toBe('Manager')
  })

  it.each(['*', '+', ',', '/'])('preserves the unsupported separator %j', (separator) => {
    expect(stripLeadingNumberCode(`123${separator}Manager`)).toBe(`${separator}Manager`)
  })

  it.each([null, undefined, ''])('preserves the empty value %j', (value) => {
    expect(stripLeadingNumberCode(value)).toBe(value)
  })

  it('keeps labels without a leading number and falls back for numeric-only values', () => {
    expect(stripLeadingNumberCode('  Manager  ')).toBe('Manager')
    expect(stripLeadingNumberCode('123')).toBe('123')
    expect(stripLeadingNumberCode(123)).toBe('123')
    expect(stripLeadingNumberCode(0)).toBe('0')
  })
})
