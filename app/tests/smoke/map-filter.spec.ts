import { expect, type Page, test } from '@playwright/test'
import { waitForMapLoad } from '../utils/maps'

// A seeded region whose categories show the parking tables.
const REGION_URL = '/regionen/parkraum-berlin-euvm'
const MAP = 'map=15/52.5/13.4'
const FILTER = encodeURIComponent(
  JSON.stringify({ by: { parkings: { operator_type: ['private'] } } }),
)

const addButton = (page: Page) => page.getByRole('button', { name: 'Filter hinzufügen' })
const pausedButton = (page: Page) => page.getByRole('button', { name: 'Filter ausgeschaltet' })
const activeSwitch = (page: Page) => page.getByRole('switch', { name: 'Filter aktiv' })
// The chips of the filter float on the map, next to the search.
const filterChips = (page: Page) => page.getByTestId('map-filter-chips')
const privateChip = (page: Page) =>
  filterChips(page).getByRole('button', { name: /Straßenparken · Betreibertyp: Privat/ })

const restLine = expect.stringMatching(/^mapfilter--.*--parkings--line-0$/)

// The layers mount once the map style has loaded, which `waitForMapLoad` does not wait for.
const mapStyleTimeout = { timeout: 15_000 }

const mapFilterLayers = (page: Page) =>
  page.evaluate(() => {
    const layers = window.__mainMap?.getStyle().layers ?? []
    return {
      rest: layers.filter((layer) => layer.id.startsWith('mapfilter--')).map((layer) => layer.id),
      styled: layers.filter((layer) => layer.id.startsWith('source:')).length,
      styledWithFilter: layers.filter(
        (layer) =>
          'source-layer' in layer &&
          layer['source-layer'] === 'parkings' &&
          !layer.id.startsWith('mapfilter--') &&
          JSON.stringify(layer.filter ?? '').includes('"operator_type"'),
      ).length,
    }
  })

const filterParam = (page: Page) =>
  JSON.parse(new URL(page.url()).searchParams.get('filter') ?? '{}') as unknown

test.describe('Smoke – map filter and the sidebar button (unauthenticated)', () => {
  test('the map mode has no panel on the right', async ({ page }) => {
    await page.goto(`${REGION_URL}?${MAP}`)
    await waitForMapLoad(page)

    await expect(page.getByRole('region', { name: 'Karte' })).toHaveCount(0)
    await expect(page.getByTestId('mode-panel-toggle')).toHaveCount(0)
  })

  test('a link with a filter shows its chip, greys out the rest and counts the map view', async ({
    page,
  }) => {
    await page.goto(`${REGION_URL}?${MAP}&filter=${FILTER}`)
    await waitForMapLoad(page)

    await expect(privateChip(page)).toBeVisible()
    await expect
      .poll(async () => (await mapFilterLayers(page)).rest, mapStyleTimeout)
      .toContainEqual(restLine)
    expect((await mapFilterLayers(page)).styledWithFilter).toBeGreaterThan(0)

    await privateChip(page).click()
    await expect(page.getByText(/\d+ von [\d.]+ Objekten im Kartenausschnitt/)).toBeVisible({
      timeout: 15_000,
    })

    // "Filter löschen" removes the filter from the link and from the map.
    await page.getByRole('button', { name: 'Filter löschen' }).click()
    await expect.poll(() => new URL(page.url()).searchParams.get('filter')).toBeNull()
    await expect.poll(async () => (await mapFilterLayers(page)).rest).toEqual([])
  })

  test('the menu of the filter button hides the rest instead of greying it out', async ({
    page,
  }) => {
    await page.goto(`${REGION_URL}?${MAP}&filter=${FILTER}`)
    await waitForMapLoad(page)
    // The layers mount once the map style has loaded, which `waitForMapLoad` does not wait for.
    await expect
      .poll(async () => (await mapFilterLayers(page)).rest.length, { timeout: 15_000 })
      .toBeGreaterThan(0)

    await addButton(page).click()
    const restStyle = page.getByRole('group', { name: 'Anzeige' })
    await expect(restStyle.getByRole('radio', { name: 'Ausgegraut' })).toBeChecked()
    await restStyle.getByText('Versteckt').click()
    await expect.poll(async () => (await mapFilterLayers(page)).rest).toEqual([])
    expect((await mapFilterLayers(page)).styledWithFilter).toBeGreaterThan(0)
    expect(filterParam(page)).toMatchObject({ unmatched: 'hidden' })

    await restStyle.getByText('Ausgegraut').click()
    await expect.poll(async () => (await mapFilterLayers(page)).rest.length).toBeGreaterThan(0)
  })

  test('a click on a grey line opens the inspector, which says why it is grey', async ({
    page,
  }) => {
    await page.goto(`${REGION_URL}?map=17/52.4946/13.4295&filter=${FILTER}`)
    await waitForMapLoad(page)

    // Off the panels, where only the rest is below the mouse. Null while the tiles load, and in a
    // database without parking data.
    const findGreyPoint = () =>
      page.evaluate(() => {
        const map = window.__mainMap
        if (!map?.areTilesLoaded()) return null
        const { left, top, width, height } = map.getCanvas().getBoundingClientRect()
        const step = 5
        for (let x = 350; x < width - 100; x += step) {
          for (let y = 100; y < height - 100; y += step) {
            const [first] = map
              .queryRenderedFeatures([x, y])
              .filter(({ source }) => source.startsWith('cat:'))
            if (first?.layer.id.includes('line-highlight')) return { x: x + left, y: y + top }
          }
        }
        return null
      })
    let point: Awaited<ReturnType<typeof findGreyPoint>> = null
    await expect
      .poll(async () => (point = await findGreyPoint()) !== null, { timeout: 15_000 })
      .toBe(true)
      .catch(() => test.skip(true, 'no parking data in this database'))
    if (!point) return

    const { x, y } = point
    await page.mouse.click(x, y)
    const notice = page.getByText('Passt nicht zum Filter: Betreibertyp')
    await expect(notice).toBeVisible()
    expect(new URL(page.url()).searchParams.get('f')).not.toBeNull()

    await page.reload()
    await expect(notice).toBeVisible({ timeout: 15_000 })
  })

  test('the switch in the menu of the filter button pauses the filter, also in the link', async ({
    page,
  }) => {
    await page.goto(`${REGION_URL}?${MAP}&filter=${FILTER}`)
    await waitForMapLoad(page)
    const restLayers = async () => (await mapFilterLayers(page)).rest
    await expect.poll(restLayers, mapStyleTimeout).toContainEqual(restLine)

    await addButton(page).click()
    await activeSwitch(page).click()
    await expect.poll(() => filterParam(page)).toMatchObject({ off: true })
    await expect.poll(restLayers).toEqual([])
    await expect(pausedButton(page)).toBeVisible()

    await page.reload()
    await waitForMapLoad(page)
    await expect(pausedButton(page)).toBeVisible()
    await expect(privateChip(page)).toBeVisible()
    await expect
      .poll(async () => (await mapFilterLayers(page)).styled, mapStyleTimeout)
      .toBeGreaterThan(0)
    expect(await restLayers()).toEqual([])

    // Who changes a filter wants to see it.
    await privateChip(page).click()
    await page.getByRole('checkbox', { name: /^Öffentlich/ }).check()
    await expect.poll(() => filterParam(page)).not.toHaveProperty('off')
    await expect.poll(restLayers).toContainEqual(restLine)
    await expect(addButton(page)).toBeVisible()
  })

  test('Summieren ignores a paused filter', async ({ page }) => {
    await page.goto(`${REGION_URL}/summieren?${MAP}&filter=${FILTER}`)
    await waitForMapLoad(page)
    const toggle = page.getByRole('checkbox', { name: /Kartenfilter berücksichtigen/ })
    await expect(toggle).toBeChecked()
    await addButton(page).click()
    await activeSwitch(page).click()
    await expect(toggle).toHaveCount(0)
    await activeSwitch(page).click()
    await expect(toggle).toBeChecked()
  })

  test('the filter button adds a chip that opens; a checkbox sets the filter in the link', async ({
    page,
  }) => {
    await page.goto(`${REGION_URL}?${MAP}`)
    await waitForMapLoad(page)

    await addButton(page).click()
    // Search finds the tag across the data sets, grouped by data set; sub-keys are not listed.
    await page.getByRole('searchbox', { name: 'Merkmal suchen' }).fill('Betreibertyp')
    const group = page.getByRole('region', { name: 'Straßenparken', exact: true })
    await expect(group.getByRole('button', { name: /Herkunft/ })).toHaveCount(0)
    await group.getByRole('button', { name: /^Betreibertyp/ }).click()

    await page.getByRole('checkbox', { name: /^Privat/ }).check()
    await expect
      .poll(() => filterParam(page))
      .toMatchObject({ by: { parkings: { operator_type: ['private'] } } })
  })

  test('the filter stays in other modes and applies there', async ({ page }) => {
    await page.goto(`${REGION_URL}?${MAP}&filter=${FILTER}`)
    await waitForMapLoad(page)

    await page
      .getByRole('navigation', { name: 'Modus' })
      .getByRole('link', { name: 'Summieren' })
      .click()
    await page.waitForURL((url) => new URL(url).pathname === `${REGION_URL}/summieren`)
    expect(filterParam(page)).toMatchObject({ by: { parkings: { operator_type: ['private'] } } })
    await expect(privateChip(page)).toBeVisible()
    // Summieren takes the map filter into its sums unless it is switched off.
    const toggle = page.getByRole('checkbox', { name: /Kartenfilter berücksichtigen/ })
    await expect(toggle).toBeChecked()
    await toggle.uncheck()
    await expect
      .poll(() => JSON.parse(new URL(page.url()).searchParams.get('sum') ?? '{}'))
      .toMatchObject({ mapFilter: false })
  })

  test('the categories close with the small button next to the panel and open again', async ({
    page,
  }) => {
    await page.goto(`${REGION_URL}?${MAP}`)
    await waitForMapLoad(page)

    const panel = page.getByTestId('sidebar-layer-controls')
    await expect(panel).toHaveAttribute('aria-hidden', 'false')
    // The close button sits right of the panel, on the line of the open button.
    const panelBox = await panel.boundingBox()
    const closeBox = await page.getByTestId('sidebar-layer-controls-close').boundingBox()
    expect(panelBox?.x).toBeLessThan(20)
    expect(closeBox?.x).toBeGreaterThan((panelBox?.x ?? 0) + (panelBox?.width ?? 0))
    expect(closeBox?.y).toBe(panelBox?.y)
    // Same height as the filter button and the search on the right.
    expect(closeBox?.height).toBe((await addButton(page).boundingBox())?.height)
    await page.getByTestId('sidebar-layer-controls-close').click()
    await expect(panel).toHaveAttribute('aria-hidden', 'true')
    await page.getByTestId('sidebar-layer-controls-open').click()
    await expect(panel).toHaveAttribute('aria-hidden', 'false')
  })

  test('on mobile the filter applies and its chip can be edited', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto(`${REGION_URL}?${MAP}&filter=${FILTER}`)
    await waitForMapLoad(page)

    await expect(privateChip(page)).toBeVisible()
    await expect
      .poll(async () => (await mapFilterLayers(page)).rest, mapStyleTimeout)
      .toContainEqual(restLine)
    await privateChip(page).click()
    await expect(page.getByRole('button', { name: 'Filter löschen' })).toBeVisible()
    await page.keyboard.press('Escape')

    await addButton(page).click()
    await activeSwitch(page).click()
    await expect.poll(async () => (await mapFilterLayers(page)).rest).toEqual([])
  })
})
