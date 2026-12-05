import { describe, expect, test } from 'vitest'
import { buildTrafficSignLayout, layoutSvgKeys } from './trafficSignLayout'

describe('buildTrafficSignLayout', () => {
  test('keeps the columns in order with their direction', () => {
    const layout = buildTrafficSignLayout([
      { d: 135, s: 'DE:240,1022-10' },
      { d: null, s: 'DE:239' },
    ])
    expect(layout).toEqual([
      {
        direction: 135,
        items: [
          { type: 'recognized', svgKey: '240' },
          { type: 'recognized', svgKey: '1022-10' },
        ],
        hiddenCount: 0,
      },
      {
        direction: null,
        items: [{ type: 'recognized', svgKey: '239' }],
        hiddenCount: 0,
      },
    ])
  })

  test('keys a bracket variant by the sign it parses to', () => {
    const [redirected] = buildTrafficSignLayout([{ d: null, s: 'DE:274.1[20]' }])
    expect(redirected?.items).toEqual([{ type: 'recognized', svgKey: '274.1-20' }])

    const [ownSvg] = buildTrafficSignLayout([{ d: null, s: 'DE:325.1[30]' }])
    expect(ownSvg?.items).toEqual([{ type: 'recognized', svgKey: '325.1[30]' }])
  })

  test('classifies unknown codes as main or supplementary signs', () => {
    const [main] = buildTrafficSignLayout([{ d: null, s: 'DE:999999' }])
    expect(main?.items).toEqual([{ type: 'unknownMain' }])

    const [supplementary] = buildTrafficSignLayout([{ d: null, s: 'DE:1099-99' }])
    expect(supplementary?.items).toEqual([{ type: 'unknownSupplementary' }])

    const [behindSign] = buildTrafficSignLayout([{ d: null, s: 'DE:1020-30,DE:1099-99' }])
    expect(behindSign?.items).toEqual([
      { type: 'recognized', svgKey: '1020-30' },
      { type: 'unknownSupplementary' },
    ])

    const [mixed] = buildTrafficSignLayout([{ d: null, s: 'DE:999999,DE:1099-99' }])
    expect(mixed?.items).toEqual([{ type: 'unknownMain' }, { type: 'unknownSupplementary' }])
  })

  test('classifies quoted and non-code text as free text', () => {
    const layout = buildTrafficSignLayout([
      { d: null, s: 'DE:244.1,"Zufahrt bis Dieffenbachstraße frei"' },
      { d: null, s: 'Rad/Fuß: Fußgänger haben Vorrang.' },
      { d: null, s: 'street_name_sign' },
    ])
    expect(layout.map((column) => column.items)).toEqual([
      [{ type: 'recognized', svgKey: '244.1' }, { type: 'freeText' }],
      [{ type: 'freeText' }],
      [{ type: 'freeText' }],
    ])
  })

  test('ignores the sentinels none and never', () => {
    const [column] = buildTrafficSignLayout([{ d: 90, s: 'DE:none' }])
    expect(column).toEqual({ direction: 90, items: [], hiddenCount: 0 })
  })

  test('shows at most four items per column and counts the rest', () => {
    const [column] = buildTrafficSignLayout([
      { d: null, s: 'DE:101,DE:250,DE:240,DE:350.1,DE:1020-30' },
    ])
    expect(column?.items).toHaveLength(4)
    expect(column?.hiddenCount).toBe(1)
  })

  test('a column without items is kept, for its direction arrow', () => {
    const [column] = buildTrafficSignLayout([{ d: 45, s: '' }])
    expect(column).toEqual({ direction: 45, items: [], hiddenCount: 0 })
  })
})

describe('layoutSvgKeys', () => {
  test('lists each SVG key once', () => {
    const layout = buildTrafficSignLayout([
      { d: null, s: 'DE:240' },
      { d: 90, s: 'DE:240,DE:1022-10,DE:274.1[20]' },
    ])
    expect(layoutSvgKeys(layout)).toEqual(['240', '1022-10', '274.1-20'])
  })
})
