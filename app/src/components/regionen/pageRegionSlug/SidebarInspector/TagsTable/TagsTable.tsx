import { twJoin } from 'tailwind-merge'
import {
  useMapActions,
  useMapInspectorRowGroupOpen,
} from '@/components/regionen/pageRegionSlug/hooks/mapState/useMapState'
import type { SourcesId } from '@/components/regionen/pageRegionSlug/mapData/mapDataSources/sources.const'
import { DisclosureChevron } from '@/components/shared/DisclosureChevron/DisclosureChevron'
import { parseMarkdownKey } from '@/components/shared/text/markdownKey'
import { useMapFilter } from '../../mapFilter/useMapFilter'
import type { InspectorFeatureProperty } from '../Inspector'
import { TagsTableRowChart } from './charts/TagsTableRowChart'
import { tableKeysColor, TagsTableRowColor } from './compositTableRows/TagsTableRowColor'
import {
  tableKeyConditionCategory,
  TagsTableRowCompositConditionCategory,
} from './compositTableRows/TagsTableRowCompositConditionCategory'
import {
  tableKeyMapillary,
  TagsTableRowCompositMapillary,
} from './compositTableRows/TagsTableRowCompositMapillary'
import {
  tableKeyMaxspeed,
  TagsTableRowCompositMaxspeed,
} from './compositTableRows/TagsTableRowCompositMaxspeed'
import {
  tableKeyHighway,
  TagsTableRowCompositParentHighway,
} from './compositTableRows/TagsTableRowCompositParentHighway'
import {
  tableKeyRoadBikelanes,
  TagsTableRowCompositRoadBikelanes,
} from './compositTableRows/TagsTableRowCompositRoadBikelanes'
import {
  tableKeyRouteRelations,
  TagsTableRowCompositRouteRelations,
} from './compositTableRows/TagsTableRowCompositRouteRelations'
import {
  tableKeySurfaceSmoothness,
  TagsTableRowCompositSurfaceSmoothness,
} from './compositTableRows/TagsTableRowCompositSurfaceSmoothness'
import {
  tableKeyTrafficSign,
  TagsTableRowCompositTrafficSign,
} from './compositTableRows/TagsTableRowCompositTrafficSign'
import {
  tableKeyTrassencoutSurveyResponse,
  TagsTableRowCompositTrassencoutSurveyResponse,
} from './compositTableRows/TagsTableRowCompositTrassencoutSurveyResponse'
import {
  tableKeyDescription,
  TagsTableRowDescription,
} from './compositTableRows/TagsTableRowDescription'
import { TagsTableRowlifecycle } from './compositTableRows/TagsTableRowLifecycle'
import { TagsTableRowValueSourceConfidence } from './compositTableRows/TagsTableRowValueSourceConfidence'
import { tableKeyWebsite, TagsTableRowWebsite } from './compositTableRows/TagsTableRowWebsite'
import { tableKeyWikipedia, TagsTableRowWikipedia } from './compositTableRows/TagsTableRowWikipedia'
import {
  type InspectorKeyRow,
  type InspectorRow,
  type InspectorRowGroup,
  type InspectorRows,
  isInspectorRowGroup,
} from './inspectorRows/inspectorRows.schema'
import { groupHasValue, rowHasValue } from './inspectorRows/rowHasValue'
import { TagsTableFilterContext } from './TagsTableFilterValue'
import {
  tagsTableBodyClass,
  tagsTableClass,
  tagsTableContainerClass,
  tagsTableLeadingClass,
  tagsTableRowClass,
} from './tagsTableLayout'
import { TagsTableRow } from './TagsTableRow'
import { TagsTableRowMarkdown } from './TagsTableRowMarkdown'
import { TagsTableRowRelatedTildaFeatures } from './TagsTableRowRelatedTildaFeatures'

type Props = {
  properties: InspectorFeatureProperty
  rows: InspectorRows
  sourceId: SourcesId | string // string = StaticDatasetsIds
  /** Properties with TILDA feature ids, see `inspector.relatedTildaFeatures` */
  relatedTildaFeaturesKeys?: string[]
}

type TableProps = Props & {
  /** The dataset of the map filter the feature belongs to: its table, or the static dataset. */
  filterDatasetId: string | undefined
}

type RowProps = Omit<Props, 'rows'> & { row: InspectorKeyRow }

const TagsTableKeyRow = ({ row, properties, sourceId, relatedTildaFeaturesKeys }: RowProps) => {
  const { key, chart } = row

  if (row.hideIfEmpty && !rowHasValue(row, properties)) return null

  if (relatedTildaFeaturesKeys?.includes(key)) {
    return (
      <TagsTableRowRelatedTildaFeatures sourceId={sourceId} tagKey={key} properties={properties} />
    )
  }

  if (chart) {
    return (
      <TagsTableRowChart sourceId={sourceId} tagKey={key} properties={properties} chart={chart} />
    )
  }

  // Handle _composit_ table rows and default case
  switch (key) {
    case tableKeyHighway: {
      return (
        <TagsTableRowCompositParentHighway
          sourceId={sourceId}
          tagKey={key}
          properties={properties}
        />
      )
    }
    case tableKeySurfaceSmoothness: {
      return (
        <TagsTableRowCompositSurfaceSmoothness
          sourceId={sourceId}
          tagKey={key}
          properties={properties}
        />
      )
    }
    case tableKeyConditionCategory: {
      return (
        <TagsTableRowCompositConditionCategory
          sourceId={sourceId}
          tagKey={key}
          properties={properties}
        />
      )
    }
    case tableKeyRoadBikelanes: {
      return (
        <TagsTableRowCompositRoadBikelanes
          sourceId={sourceId}
          tagKey={key}
          properties={properties}
        />
      )
    }
    case tableKeyMaxspeed: {
      return (
        <TagsTableRowCompositMaxspeed sourceId={sourceId} tagKey={key} properties={properties} />
      )
    }
    case tableKeyMapillary: {
      return (
        <TagsTableRowCompositMapillary sourceId={sourceId} tagKey={key} properties={properties} />
      )
    }
    case tableKeyRouteRelations: {
      return (
        <TagsTableRowCompositRouteRelations
          sourceId={sourceId}
          tagKey={key}
          properties={properties}
        />
      )
    }
    case tableKeyDescription: {
      return <TagsTableRowDescription sourceId={sourceId} tagKey={key} properties={properties} />
    }
    case tableKeyWebsite: {
      return <TagsTableRowWebsite sourceId={sourceId} tagKey={key} properties={properties} />
    }
    case tableKeyWikipedia: {
      return <TagsTableRowWikipedia sourceId={sourceId} tagKey={key} properties={properties} />
    }
    case tableKeyTrafficSign: {
      return (
        <TagsTableRowCompositTrafficSign sourceId={sourceId} tagKey={key} properties={properties} />
      )
    }
    case tableKeyTrassencoutSurveyResponse: {
      return (
        <TagsTableRowCompositTrassencoutSurveyResponse
          sourceId={sourceId}
          tagKey={key}
          properties={properties}
        />
      )
    }
    default: {
      if (tableKeysColor.includes(key)) {
        return <TagsTableRowColor sourceId={sourceId} tagKey={key} properties={properties} />
      }

      // Whenever we have a `foo_source` or `foo_confidence` (or both) in addition to `foo`, we render this variation
      if (properties[key] && (properties[`${key}_source`] || properties[`${key}_confidence`])) {
        return (
          <TagsTableRowValueSourceConfidence
            sourceId={sourceId}
            tagKey={key}
            properties={properties}
          />
        )
      }

      const value = properties[key]
      if (parseMarkdownKey(key).isMarkdown && value) {
        return <TagsTableRowMarkdown sourceId={sourceId} tagKey={key} markdown={value} />
      }

      return <TagsTableRow sourceId={sourceId} tagKey={key} tagValue={properties[key]} />
    }
  }
}

/** Splits the rows into groups and the runs of rows between them. Each gets its own `<tbody>` in the same table. */
const toSections = (rows: InspectorRow[]) => {
  const sections: (InspectorRowGroup | InspectorKeyRow[])[] = []
  for (const row of rows) {
    const last = sections.at(-1)
    if (isInspectorRowGroup(row)) sections.push(row)
    else if (Array.isArray(last)) last.push(row)
    else sections.push([row])
  }
  return sections
}

type GroupProps = Omit<Props, 'rows'> & { group: InspectorRowGroup }

const TagsTableRowGroup = ({ group, ...rowProps }: GroupProps) => {
  const groupId = `${rowProps.sourceId}--${group.group}`
  const open = useMapInspectorRowGroupOpen(groupId, group.defaultOpen ?? false)
  const { setInspectorRowGroupOpen } = useMapActions()

  if (!groupHasValue(group, rowProps.properties)) return null

  return (
    <tbody className={tagsTableBodyClass}>
      <tr className={tagsTableRowClass}>
        <td colSpan={2}>
          <button
            type="button"
            className="flex w-full cursor-pointer items-center text-left text-sm font-semibold text-gray-600 hover:text-gray-900"
            aria-expanded={open}
            onClick={() => setInspectorRowGroupOpen(groupId, !open)}
          >
            <DisclosureChevron open={open} side="leading" className="mr-1 -ml-1 size-5" />
            {group.group}
          </button>
        </td>
      </tr>
      {open && group.rows.map((row) => <TagsTableKeyRow key={row.key} row={row} {...rowProps} />)}
    </tbody>
  )
}

export const TagsTable = ({ rows, filterDatasetId, ...rowProps }: TableProps) => {
  const { datasets } = useMapFilter()
  const dataset = datasets.find(({ id, active }) => active && id === filterDatasetId)
  const sections = toSections(
    rows === 'all' ? Object.keys(rowProps.properties).map((key) => ({ key })) : rows,
  )

  return (
    <TagsTableFilterContext value={{ dataset, properties: rowProps.properties }}>
      <div className={tagsTableContainerClass}>
        <table className={tagsTableClass}>
          <thead className="sr-only">
            <tr>
              <th
                scope="col"
                className={twJoin(
                  'py-1.5 pr-2 pl-2 text-left text-sm',
                  tagsTableLeadingClass,
                  'font-semibold text-gray-900',
                )}
              >
                Schlüssel
              </th>
              <th
                scope="col"
                className={twJoin(
                  'px-2 py-1.5 text-left text-sm',
                  tagsTableLeadingClass,
                  'font-semibold text-gray-900',
                )}
              >
                Wert
              </th>
            </tr>
          </thead>
          <tbody className={tagsTableBodyClass}>
            <TagsTableRowlifecycle
              sourceId={rowProps.sourceId}
              tagKey="lifecycle"
              properties={rowProps.properties}
            />
          </tbody>
          {sections.map((section) =>
            Array.isArray(section) ? (
              <tbody key={`rows-${section[0]?.key}`} className={tagsTableBodyClass}>
                {section.map((row) => (
                  <TagsTableKeyRow key={row.key} row={row} {...rowProps} />
                ))}
              </tbody>
            ) : (
              <TagsTableRowGroup key={`group-${section.group}`} group={section} {...rowProps} />
            ),
          )}
        </table>
      </div>
    </TagsTableFilterContext>
  )
}
