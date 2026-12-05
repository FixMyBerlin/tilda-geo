import type { FileMapDataSubcategory } from '../types'
import { defaultStyleHidden } from './defaultStyle/defaultStyleHidden'
import { trafficSignPositionsStyle, trafficSignsSource } from './trafficSignsSharedStyle.const'

const subcatId = 'signs'
export type SubcatSignsId = typeof subcatId
export type SubcatSignsStyleIds = 'default'

/** Verkehrszeichen in the Parkraum category; the same signs as the radinfra category, one style. */
export const subcat_signs: FileMapDataSubcategory = {
  id: subcatId,
  name: 'Schilder',
  ui: 'dropdown',
  sourceId: trafficSignsSource,
  styles: [defaultStyleHidden, trafficSignPositionsStyle],
}
