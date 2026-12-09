import { describe, expect, test } from 'vitest'
import { parseUrlListValue, shortUrlLabel } from './urlValues'

describe('parseUrlListValue', () => {
  test('reads a single URL', () => {
    expect(parseUrlListValue('https://youtu.be/sg1eyb71ugQ')).toEqual([
      'https://youtu.be/sg1eyb71ugQ',
    ])
  })

  test('reads a semicolon-separated list and trims the parts', () => {
    expect(parseUrlListValue('https://a.de/x; http://b.de/y;')).toEqual([
      'https://a.de/x',
      'http://b.de/y',
    ])
  })

  test('keeps text around a URL as text', () => {
    expect(parseUrlListValue('© OpenStreetMap contributors, https://osm.org/way/1')).toBeNull()
    expect(parseUrlListValue('siehe https://a.de')).toBeNull()
    expect(parseUrlListValue('http://srvgis/AG Radschulwegplan.html#zehn')).toBeNull()
  })

  test('needs every list part to be a URL', () => {
    expect(parseUrlListValue('https://a.de;foo')).toBeNull()
  })

  test('allows only http and https', () => {
    expect(parseUrlListValue('javascript:alert(1)')).toBeNull()
    expect(parseUrlListValue('JAVASCRIPT://a.de/%0Aalert(1)')).toBeNull()
    expect(parseUrlListValue('mailto:a@b.de')).toBeNull()
    expect(parseUrlListValue('ftp://a.de/file')).toBeNull()
    expect(parseUrlListValue('www.example.de')).toBeNull()
  })

  test('returns null for empty values and broken URLs', () => {
    expect(parseUrlListValue('')).toBeNull()
    expect(parseUrlListValue(' ; ')).toBeNull()
    expect(parseUrlListValue('https://')).toBeNull()
    expect(parseUrlListValue('https://exa mple.de')).toBeNull()
  })
})

describe('shortUrlLabel', () => {
  test('drops scheme, www. and the trailing slash', () => {
    expect(shortUrlLabel('https://www.mueggelseeperle.de/')).toBe('mueggelseeperle.de')
    expect(shortUrlLabel('http://www.rv-rudow.de')).toBe('rv-rudow.de')
  })

  test('keeps short URLs whole', () => {
    expect(shortUrlLabel('https://risi.muenchen.de/risi/detail/5555983')).toBe(
      'risi.muenchen.de/risi/detail/5555983',
    )
    expect(shortUrlLabel('https://alt.radparken.info/bahnhof/4234/#a-1')).toBe(
      'alt.radparken.info/bahnhof/4234#a-1',
    )
  })

  test('drops a long query and marks it', () => {
    expect(
      shortUrlLabel(
        'https://tilda-geo.de/regionen/infravelo?map=18.8/52.680215/13.24319&config=abc&v=2',
      ),
    ).toBe('tilda-geo.de/regionen/infravelo…')
    expect(
      shortUrlLabel('https://www.openstreetmap.org/query?lat=48.14&lon=11.55#map=18/48.14/11.55'),
    ).toBe('openstreetmap.org/query…')
  })

  test('shortens a long path to host and last segment', () => {
    expect(
      shortUrlLabel(
        'https://muenchenunterwegs.de/content/855/download/20240306-rsv-altstadtradlring-brienner-odeonsplatz-ludwigstr-2.pdf',
      ),
    ).toBe('muenchenunterwegs.de/…/20240306-rsv…igstr-2.pdf')
    expect(
      shortUrlLabel('https://muenchenunterwegs.de/radentscheid/massnahmen/isartalstrasse/pdf'),
    ).toBe('muenchenunterwegs.de/…/pdf')
  })

  test('decodes the path for reading', () => {
    expect(shortUrlLabel('https://a.de/Stadt%20Koenigs%20Wusterhausen.jpg')).toBe(
      'a.de/Stadt Koenigs Wusterhausen.jpg',
    )
  })
})
