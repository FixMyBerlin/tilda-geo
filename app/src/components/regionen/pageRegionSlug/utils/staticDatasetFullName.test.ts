import { describe, expect, test } from 'vitest'
import { regionDatasetFullName, staticDatasetFullName } from './staticDatasetFullName'

describe('staticDatasetFullName', () => {
  test('joins pretitle and title, puts the subtitle in brackets', () => {
    expect(
      staticDatasetFullName({
        pretitle: 'Radnetz Deutschland',
        title: 'Datensatz C',
        subtitle: 'Netzabgleich je Kante',
      }),
    ).toBe('Radnetz Deutschland – Datensatz C (Netzabgleich je Kante)')
  })

  test('skips missing and empty parts', () => {
    expect(staticDatasetFullName({ title: 'Zielnetz' })).toBe('Zielnetz')
    expect(staticDatasetFullName({ pretitle: '', title: 'Zielnetz', subtitle: null })).toBe(
      'Zielnetz',
    )
    expect(staticDatasetFullName({ title: 'Zielnetz', subtitle: 'Entwurf' })).toBe(
      'Zielnetz (Entwurf)',
    )
  })
})

describe('regionDatasetFullName', () => {
  test('is the full name of the config without a style group', () => {
    expect(regionDatasetFullName({ title: 'Zielnetz', styleGroup: null })).toBe('Zielnetz')
  })

  test('puts the full name of the style group in front of a style', () => {
    expect(
      regionDatasetFullName({
        title: 'Standard',
        subtitle: 'Oberfläche',
        styleGroup: { pretitle: 'Radnetz', title: 'Datensatz B' },
      }),
    ).toBe('Radnetz – Datensatz B – Standard (Oberfläche)')
  })
})
