import type { FileMapDataSubcategory } from '../types'
import { defaultStyleHidden } from './defaultStyle/defaultStyleHidden'
import { layers_maxspeed_above40 } from './layers/maxspeed_above40'
import { layers_maxspeed_all } from './layers/maxspeed_all'
import { layers_maxspeed_below30 } from './layers/maxspeed_below30'
import { wrapSourceLayers } from './layers/utils/wrapSourceLayers'

const DESC_DAY = [
  'Tempo werktags (Mo–Fr) tagsüber (7–19 Uhr). Bei unterschiedlichen Angaben je Fahrtrichtung wird die höhere Geschwindigkeit gewählt.',
]
const DESC_BELOW_30 = [
  'Höchstens 30 km/h werktags (Mo–Fr) tagsüber (7–19 Uhr). Nachts oder am Wochenende kann mehr erlaubt sein, siehe „≥ 40 km/h zeitweise“.',
]
const DESC_SOMETIMES_40 = [
  'Mindestens 40 km/h zu irgendeiner Zeit, auch wenn werktags tagsüber Tempo 30 gilt. Die Farbe zeigt das höchste Tempo der Woche.',
]

const subcatId = 'maxspeed'
const source = 'atlas_roads'
const sourceLayer = 'roads'
export type SubcatMaxspeedId = typeof subcatId
export type SubcatMaxspeedStyleIds = 'default' | 'below30' | 'above40'

// An entry ends below the next one: its color stands for its own speeds, not for all from there on.
// The last one takes in walking speed (7 km/h).
// The entries of "above40" do not filter: their color is the highest speed of the week, which the
// map works out from several tags.
export const subcat_maxspeed: FileMapDataSubcategory = {
  id: subcatId,
  name: 'Höchstgeschwindigkeit',
  ui: 'dropdown',
  sourceId: source,
  styles: [
    defaultStyleHidden,
    {
      id: 'default',
      name: 'Werktags tagsüber',
      layers: wrapSourceLayers({
        layers: layers_maxspeed_all,
        source,
        sourceLayer,
      }),
      legends: [
        {
          id: 'tl-80',
          name: '≥ 80 km/h',
          desc: DESC_DAY,
          filter: { table: sourceLayer, key: 'maxspeed', condition: { min: 80 } },
          style: { type: 'line', color: '#b80505', width: 2 },
        },
        {
          id: 'tl-60',
          name: '≥ 60 km/h',
          desc: DESC_DAY,
          filter: { table: sourceLayer, key: 'maxspeed', condition: { min: 60, max: 79 } },
          style: { type: 'line', color: '#e92d07', width: 2 },
        },
        {
          id: 'tl-50',
          name: '≥ 50 km/h',
          desc: DESC_DAY,
          filter: { table: sourceLayer, key: 'maxspeed', condition: { min: 50, max: 59 } },
          style: { type: 'line', color: '#fc7c40', width: 2 },
        },
        {
          id: 'tl-40',
          name: '≥ 40 km/h',
          desc: DESC_DAY,
          filter: { table: sourceLayer, key: 'maxspeed', condition: { min: 40, max: 49 } },
          style: { type: 'line', color: '#eeb449', width: 2 },
        },
        {
          id: 'tl-30',
          name: '≥ 30 km/h',
          desc: DESC_DAY,
          filter: { table: sourceLayer, key: 'maxspeed', condition: { min: 30, max: 39 } },
          style: { type: 'line', color: '#2cb587', width: 2 },
        },
        {
          id: 'tl-20',
          name: '< 30 km/h',
          desc: DESC_DAY,
          filter: { table: sourceLayer, key: 'maxspeed', condition: { max: 29 } },
          style: { type: 'line', color: '#08aec4', width: 2 },
        },
      ],
    },
    {
      id: 'below30',
      name: '≤ 30 km/h werktags tagsüber',
      layers: wrapSourceLayers({
        layers: layers_maxspeed_below30,
        source,
        sourceLayer,
      }),
      legends: [
        {
          id: 'tl-30',
          name: '≥ 30 km/h',
          desc: DESC_BELOW_30,
          filter: { table: sourceLayer, key: 'maxspeed', condition: { min: 30, max: 39 } },
          style: { type: 'line', color: '#2cb587', width: 2 },
        },
        {
          id: 'tl-20',
          name: '< 30 km/h',
          desc: DESC_BELOW_30,
          filter: { table: sourceLayer, key: 'maxspeed', condition: { max: 29 } },
          style: { type: 'line', color: '#08aec4', width: 2 },
        },
      ],
    },
    {
      id: 'above40',
      name: '≥ 40 km/h zeitweise',
      layers: wrapSourceLayers({
        layers: layers_maxspeed_above40,
        source,
        sourceLayer,
      }),
      legends: [
        {
          id: 'tl-80',
          name: '≥ 80 km/h',
          desc: DESC_SOMETIMES_40,
          style: { type: 'line', color: '#b80505', width: 2 },
        },
        {
          id: 'tl-60',
          name: '≥ 60 km/h',
          desc: DESC_SOMETIMES_40,
          style: { type: 'line', color: '#e92d07', width: 2 },
        },
        {
          id: 'tl-50',
          name: '≥ 50 km/h',
          desc: DESC_SOMETIMES_40,
          style: { type: 'line', color: '#fc7c40', width: 2 },
        },
        {
          id: 'tl-40',
          name: '≥ 40 km/h',
          desc: DESC_SOMETIMES_40,
          style: { type: 'line', color: '#eeb449', width: 2 },
        },
      ],
    },
  ],
}
