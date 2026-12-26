import type React from 'react'
import { createContext, use } from 'react'
import type { InspectorFeatureProperty } from '../Inspector'
import { TagsTableFilterEntry } from './TagsTableFilterEntry'
import { type InspectorFilterDataset, inspectorValuePatch } from './utils/inspectorValuePatch'

/** The feature a table shows and its dataset of the map filter, when that is on the map. */
export const TagsTableFilterContext = createContext<{
  dataset: InspectorFilterDataset | undefined
  properties: InspectorFeatureProperty
}>({ dataset: undefined, properties: {} })

type Props = {
  tagKey: string
  tagValue: unknown
  children: React.ReactNode
}

/** A value of the table; it filters the dataset of its feature where the map filter can take it. */
export const TagsTableFilterValue = ({ tagKey, tagValue, children }: Props) => {
  const { dataset, properties } = use(TagsTableFilterContext)
  return (
    <TagsTableFilterEntry patch={inspectorValuePatch(dataset, properties, tagKey, tagValue)}>
      {children}
    </TagsTableFilterEntry>
  )
}
