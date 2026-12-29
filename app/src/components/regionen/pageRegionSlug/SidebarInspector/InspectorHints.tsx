import type { StoreFeaturesInspector } from '@/components/regionen/pageRegionSlug/hooks/mapState/useMapState'
import { useBg3dParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useBg3dParam'
import { mapFilterStaticId } from '../mapFilter/mapFilterStaticDatasets'
import { useMapFilter } from '../mapFilter/useMapFilter'
import { parseSourceKeyStaticDatasets } from '../utils/sourceKeyUtils/sourceKeyUtilsStaticDataset'

const isMacPlatform =
  typeof navigator !== 'undefined' &&
  (/Mac|iPhone|iPad|iPod/i.test(navigator.platform) || /Mac OS X/i.test(navigator.userAgent))

type Props = {
  features: StoreFeaturesInspector['inspectorFeatures']
}

/** Whether the map filter offers a dataset of the features. */
const useCanFilter = (features: Props['features']) => {
  const { datasets } = useMapFilter()
  return features.some((feature) => {
    const staticId = mapFilterStaticId(parseSourceKeyStaticDatasets(feature.source).sourceId)
    return datasets.some(
      ({ id, active }) => active && (id === feature.sourceLayer || id === staticId),
    )
  })
}

/** Shortcut hints shown below the Höhenprofil block in the inspector. */
export const InspectorHints = ({ features }: Props) => {
  const { is3dActive } = useBg3dParam()
  const canFilter = useCanFilter(features)
  const multiSelectModifier = isMacPlatform ? '⌘' : 'Strg'
  // MapLibre drag-rotate uses Ctrl (not ⌘) on all platforms; German Windows label is Strg.
  const rotateModifier = isMacPlatform ? 'Control' : 'Strg'

  return (
    <div className="space-y-1 text-xs leading-snug text-gray-500">
      <p>Mehrfachauswahl: {multiSelectModifier} + Klick</p>
      {canFilter ? (
        <p className="max-sm:hidden pointer-coarse:hidden">
          Filtern: ⇧ (Umschalt) über einem Wert halten zeigt auf der Karte nur Daten mit diesem
          Wert. ⇧ + Klick setzt oder entfernt den Filter.
        </p>
      ) : null}
      {is3dActive ? (
        <p>3D drehen/neigen: rechte Maustaste ziehen (oder {rotateModifier} + Ziehen)</p>
      ) : null}
    </div>
  )
}
