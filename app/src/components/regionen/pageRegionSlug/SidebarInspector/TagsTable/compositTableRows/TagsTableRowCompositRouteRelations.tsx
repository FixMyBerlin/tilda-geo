import { Disclosure, DisclosureButton, DisclosurePanel } from '@headlessui/react'
import { ChevronRightIcon } from '@heroicons/react/16/solid'
import type React from 'react'
import { twJoin } from 'tailwind-merge'
import { MotionCollapse } from '@/components/shared/motion/MotionCollapse'
import { getOsmUrl } from '@/components/shared/utils/getOsmUrl'
import {
  pseudoRouteRelationTypes,
  routeRelationTypes,
} from '@/data/processingTypes/routeRelationTypes.const'
import { useMapFilterPatchOnMap } from '../../../mapFilter/useMapFilterPatch'
import { routeRelationsKey, routeRelationTitle } from '../../../routeRelations/routeRelations'
import { useRouteRelations } from '../../../routeRelations/useRouteRelations'
import { TagsTableFilterEntry } from '../TagsTableFilterEntry'
import {
  tagsTableLabelCellClass,
  tagsTableLabelContentClass,
  tagsTableRowClass,
  tagsTableValueCellClass,
} from '../tagsTableLayout'
import { ConditionalFormattedKey } from '../translations/ConditionalFormattedKey'
import { ValueDisclosure, ValueDisclosureButton, ValueDisclosurePanel } from '../ValueDisclosure'
import type { CompositTableRow } from './types'

export const tableKeyRouteRelations = 'composit_route_relations'

/** One route type or network class, closed by default; the pill shows how many entries it holds. */
const RouteGroup = ({
  label,
  count,
  children,
}: {
  label: string
  count: number
  children: React.ReactNode
}) => (
  <Disclosure as="div" className="mt-1">
    <DisclosureButton className="group/group flex cursor-pointer items-center gap-1 text-xs text-gray-400 hover:text-gray-700">
      <ChevronRightIcon
        aria-hidden
        className="size-3.5 transition-transform group-data-open/group:rotate-90"
      />
      {label}
      <span className="rounded-full bg-gray-100 px-1.5 text-[11px] leading-4 text-gray-500 tabular-nums">
        {count}
      </span>
    </DisclosureButton>
    <DisclosurePanel static>
      {({ open }) => (
        <MotionCollapse open={open}>
          {/* Entries without gaps, so the pointer never leaves one for the space between */}
          <ul className="pt-0.5 pl-4.5">{children}</ul>
        </MotionCollapse>
      )}
    </DisclosurePanel>
  </Disclosure>
)

/**
 * Route relations (`route_relations`) the way belongs to, grouped by route type, followed by
 * pseudo relations (network classes from external data). The groups start closed. An entry filters
 * the map by its route or class on every table on the map with `route_relations`: hovering
 * previews it, a click keeps it.
 */
export const TagsTableRowCompositRouteRelations = ({ sourceId, properties }: CompositTableRow) => {
  const { routes, pseudo } = useRouteRelations(properties[routeRelationsKey])
  const patchOnMap = useMapFilterPatchOnMap()

  if (routes.length === 0 && pseudo.length === 0) return null

  const entryCount =
    routes.reduce((sum, { relations }) => sum + relations.length, 0) + pseudo.length
  // An entry of `route_relations`: a relation id, or a pseudo class as `<group>:<class>`.
  const patch = (entry: string) => patchOnMap(routeRelationsKey, [entry])

  return (
    <tr className={tagsTableRowClass}>
      <td className={twJoin(tagsTableLabelCellClass, 'text-gray-900')}>
        <span className={tagsTableLabelContentClass}>
          <ConditionalFormattedKey sourceId={sourceId} tagKey={routeRelationsKey} />
        </span>
      </td>
      <td className={twJoin(tagsTableValueCellClass, 'text-gray-500')}>
        <ValueDisclosure>
          <ValueDisclosureButton>
            <p className="text-xs text-gray-400">
              {entryCount === 1 ? '1 Eintrag' : `${entryCount} Einträge`}
            </p>
          </ValueDisclosureButton>
          <ValueDisclosurePanel>
            <p>
              Der ausgewählte Weg gehört zu diesen Routen aus OpenStreetMap und zu diesen Netzen aus
              externen Daten, nach Art gruppiert. Die Liste hilft, den Bezug zu den Daten
              nachzuvollziehen.
            </p>
            <p>
              Wenn Sie mit der Maus über einen Eintrag fahren, zeigt die Karte nur die Wege dieser
              Route und die übrigen grau. Ein Klick behält das als Filter, bis Sie ihn wieder lösen.
              Der Link zu OpenStreetMap zeigt die Rohdaten der Relation.
            </p>
          </ValueDisclosurePanel>
        </ValueDisclosure>
        {routes.map(({ route, relations }) => (
          <RouteGroup key={route} label={routeRelationTypes[route].label} count={relations.length}>
            {relations.map(({ relationId, detail }) => (
              <li key={relationId}>
                <TagsTableFilterEntry
                  patch={patch(String(relationId))}
                  osmHref={getOsmUrl(`/relation/${relationId}`)}
                >
                  {routeRelationTitle(relationId, detail)}
                </TagsTableFilterEntry>
              </li>
            ))}
          </RouteGroup>
        ))}
        {pseudo.map(({ group, value }) => (
          <RouteGroup key={group} label={pseudoRouteRelationTypes[group].label} count={1}>
            <li>
              <TagsTableFilterEntry patch={patch(`${group}:${value}`)}>
                {value}
              </TagsTableFilterEntry>
            </li>
          </RouteGroup>
        ))}
      </td>
    </tr>
  )
}
