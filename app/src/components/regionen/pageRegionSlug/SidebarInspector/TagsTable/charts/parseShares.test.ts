import { describe, expect, test } from 'vitest'
import { parseShares } from './parseShares'

describe('parseShares', () => {
  test('parses labels with brackets', () => {
    const shares = parseShares(
      '47 % Sonstige Wege (Gehwege, Wege durch Grünflächen, Plätze); 41 % Radweg; 10 % Keine Radinfrastruktur vorhanden; 2 % Gemeinsamer Geh- und Radweg mit Z240',
    )
    expect(shares?.map(({ label, percentText }) => [label, percentText])).toEqual([
      ['Sonstige Wege (Gehwege, Wege durch Grünflächen, Plätze)', '47\u00a0%'],
      ['Radweg', '41\u00a0%'],
      ['Keine Radinfrastruktur vorhanden', '10\u00a0%'],
      ['Gemeinsamer Geh- und Radweg mit Z240', '2\u00a0%'],
    ])
  })

  test('keeps semicolons inside brackets in the label', () => {
    expect(parseShares('60 % Sonstige (a; b); 40 % Radweg')?.map(({ label }) => label)).toEqual([
      'Sonstige (a; b)',
      'Radweg',
    ])
  })

  test('appends the part under 1 % as a rest', () => {
    const shares = parseShares('65 % primary; 33 % path')
    expect(
      shares?.map(({ label, percentText, width, isRest }) => [label, percentText, width, isRest]),
    ).toEqual([
      ['primary', '65\u00a0%', 65, undefined],
      ['path', '33\u00a0%', 33, undefined],
      ['Rest', '2\u00a0%', 2, true],
    ])
  })

  test('scales the widths down to 100 when rounding adds up to more', () => {
    const shares = parseShares('1 % 0,90 m (Radweg); 100 % 1,50 m (Radweg)')
    expect(shares).toHaveLength(2)
    expect(shares!.reduce((sum, share) => sum + share.width, 0)).toBeCloseTo(100)
  })

  test('parses a single entry', () => {
    expect(parseShares('100 % Radweg')).toEqual([
      { label: 'Radweg', percentText: '100\u00a0%', width: 100 },
    ])
  })

  test('returns null for text it cannot read', () => {
    expect(parseShares('Radweg')).toBeNull()
    expect(parseShares('47 % Radweg; Schutzstreifen')).toBeNull()
    expect(parseShares('99 % Radweg; <1 % Kreuzungsbereich')).toBeNull()
    expect(parseShares('')).toBeNull()
    expect(parseShares(undefined)).toBeNull()
    expect(parseShares(12)).toBeNull()
  })
})
