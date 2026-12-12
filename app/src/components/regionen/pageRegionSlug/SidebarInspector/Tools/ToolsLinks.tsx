import { Fragment } from 'react'
import { useMapInspectorClickLngLat } from '@/components/regionen/pageRegionSlug/hooks/mapState/useMapState'
import { useBackgroundParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useBackgroundParam'
import { useMapParam } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useMapParam'
import { sourcesBackgroundsRaster } from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/sourcesBackgroundsRaster.const'
import type {
  MapDataOsmIdConfig,
  MapDataSourceInspectorEditor,
} from '@/components/regionen/pageRegionSlug/mapData/types'
import { useStreetImageryParam } from '@/components/regionen/pageRegionSlug/streetImagery/useStreetImageryParam'
import { Link } from '@/components/shared/links/Link'
import type { InspectorFeature } from '../Inspector'
import {
  editorBackground,
  editorPhotoParams,
  maidUrl,
  osmEditIdUrl,
} from './osmUrls/editorLinkParams'
import { editorUrl } from './osmUrls/editorUrl'
import { extractOsmTypeIdByConfig } from './osmUrls/extractOsmTypeIdByConfig'
import { historyUrl, osmEditJosmUrl, osmOrgUrl } from './osmUrls/osmUrls'
import { pointNearClick } from './osmUrls/pointNearClick'
import { type ToolsOption, ToolsSplitButton } from './ToolsSplitButton'
import { useImageryOptions } from './useImageryOptions'
import { useNewNoteOptions } from './useNewNoteOptions'

type ToolsLinksProps = {
  feature: InspectorFeature['feature']
  editors?: MapDataSourceInspectorEditor[]
  osmIdConfig?: MapDataOsmIdConfig
}

/** The options that have a link; a feature without an OSM id has none for OSM and editing. */
const withHref = (options: (Omit<ToolsOption, 'href'> & { href: string | false | undefined })[]) =>
  options.flatMap(({ href, ...option }) => (href ? [{ ...option, href }] : []))

export const ToolsLinks = ({ feature, editors, osmIdConfig }: ToolsLinksProps) => {
  const osmTypeId = extractOsmTypeIdByConfig(feature.properties, osmIdConfig)
  const { mapParam } = useMapParam()
  const clickLngLat = useMapInspectorClickLngLat()
  const { backgroundParam } = useBackgroundParam()
  const streetImagery = useStreetImageryParam()
  const imageryOptions = useImageryOptions(feature.geometry)
  const noteOptions = useNewNoteOptions({
    properties: feature.properties,
    geometry: feature.geometry,
    osmIdConfig,
  })

  // The editors open with what the TILDA map shows: its background (private ones stay in TILDA,
  // their tiles need the TILDA login) and its street imagery.
  const backgroundSource = sourcesBackgroundsRaster.find((source) => source.id === backgroundParam)
  const photoParams = editorPhotoParams({
    providers: streetImagery.providers,
    date: streetImagery.date,
    photoType: streetImagery.photoType,
    photo: streetImagery.photo,
  })

  const osmOptions = withHref([
    { id: 'osm', label: 'OpenStreetMap', href: osmOrgUrl(osmTypeId) },
    { id: 'history', label: 'Änderungshistorie', href: historyUrl(osmTypeId) },
    {
      id: 'changeset',
      label: 'Changeset',
      href:
        Boolean(feature.properties.changeset_id) &&
        `https://www.openstreetmap.org/changeset/${feature.properties.changeset_id}`,
    },
    {
      id: 'osmcha',
      label: 'OSMCha',
      href:
        Boolean(feature.properties.changeset_id) &&
        `https://osmcha.org/changesets/${feature.properties.changeset_id}`,
    },
  ])

  const editOptions = withHref([
    {
      id: 'maid',
      label: 'MAID',
      title: 'MAID für Radinfrastruktur',
      href: maidUrl({
        ...osmTypeId,
        lngLat: pointNearClick(feature.geometry, clickLngLat),
        zoom: Math.max(mapParam.zoom, 17),
        background: editorBackground(backgroundSource, 'maid'),
        photoParams,
      }),
    },
    {
      id: 'id',
      label: 'iD',
      href: osmEditIdUrl({
        ...osmTypeId,
        background: editorBackground(backgroundSource, 'id'),
        photoParams,
      }),
    },
    { id: 'josm', label: 'JOSM', href: osmEditJosmUrl(osmTypeId) },
    ...(editors ?? []).map(({ urlTemplate, name, idKey }) => ({
      id: `editor:${name}`,
      label: name,
      href: editorUrl({
        urlTemplate,
        geometry: feature.geometry,
        osmTypeId,
        editorId: idKey && feature.properties[idKey],
      }),
    })),
  ])

  return (
    <section className="pb-1 text-xs">
      <div className="flex flex-wrap gap-2">
        <ToolsSplitButton group="osm" label="Ansehen" options={osmOptions} />
        <ToolsSplitButton group="edit" label="Bearbeiten" options={editOptions} />
        <ToolsSplitButton group="imagery" label="Straßenfotos" options={imageryOptions} />
        <ToolsSplitButton
          group="note"
          label={osmTypeId.osmType === 'way' ? 'Hinweis zum Weg' : 'Hinweis zum Objekt'}
          optionFirst
          options={noteOptions}
        />
      </div>

      {feature.properties.geom_sources === feature.properties.tag_sources ? (
        <OsmSources idString={feature.properties.geom_sources} title="OpenStreetMap" />
      ) : (
        <>
          <OsmSources idString={feature.properties.geom_sources} title="OpenStreetMap (Geometry)" />
          <OsmSources idString={feature.properties.tag_sources} title="OpenStreetMap (Tags)" />
        </>
      )}
    </section>
  )
}

type OsmSourcesProps = {
  idString: string | undefined
  title: string
}

const OsmSources = ({ idString, title }: OsmSourcesProps) => {
  if (!idString) return null

  const sourceIds = idString
    .split(';')
    .map((id) => id.trim())
    .filter(Boolean)

  if (sourceIds.length === 0) return null

  return (
    <div className="mt-3">
      <span className="text-gray-600">{title}: </span>
      {sourceIds.map((id, index) => {
        const osmTypeId = extractOsmTypeIdByConfig({ id }, { osmTypeId: 'id' })
        const osmUrlHref = osmOrgUrl(osmTypeId)

        if (!osmUrlHref) return null

        return (
          <Fragment key={id}>
            <Link blank href={osmUrlHref}>
              {id}
            </Link>
            {index < sourceIds.length - 1 && ', '}
          </Fragment>
        )
      })}
    </div>
  )
}
