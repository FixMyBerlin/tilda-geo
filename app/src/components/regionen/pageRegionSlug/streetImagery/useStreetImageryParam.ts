import type { DateRange } from '@osm-editor-kit/street-imagery'
import {
  compactStreetImageryParam,
  DEFAULT_STREET_IMAGERY_PARAM,
  DEFAULT_STREET_IMAGERY_STYLE,
  defaultStreetImageryDate,
  type StreetImageryStyleId,
} from '@osm-editor-kit/street-imagery/url-param'
import { useState } from 'react'
import { useRegionSearchNavigation } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useRegionSearchNavigation'
import { searchParamsRegistry } from '@/shared/regionen/searchParamsRegistry'
import type { StreetImageryParam, StreetImageryProviderId } from './streetImageryParam'

export const useStreetImageryParam = () => {
  const { search, updateSearch } = useRegionSearchNavigation()
  const [defaultDate] = useState(() => defaultStreetImageryDate())
  const param = search[searchParamsRegistry.photos] ?? DEFAULT_STREET_IMAGERY_PARAM

  const update = (change: (current: StreetImageryParam) => StreetImageryParam) => {
    updateSearch(
      (prev) => ({
        [searchParamsRegistry.photos]: compactStreetImageryParam(
          change(prev[searchParamsRegistry.photos] ?? DEFAULT_STREET_IMAGERY_PARAM),
        ),
      }),
      { replace: true },
    )
  }

  const toggleProvider = (providerId: StreetImageryProviderId) => {
    update((current) => {
      const providers = current.providers.includes(providerId)
        ? current.providers.filter((id) => id !== providerId)
        : [...current.providers, providerId]
      return { ...current, providers }
    })
  }

  const setStyle = (style: StreetImageryStyleId) => update((current) => ({ ...current, style }))

  const setDate = (date: DateRange) => update((current) => ({ ...current, date }))

  const setPhotoType = (photoType: StreetImageryParam['photoType']) =>
    update((current) => ({ ...current, photoType }))

  const setPhoto = (photo: StreetImageryParam['photo']) =>
    update((current) => ({ ...current, photo }))

  return {
    providers: param.providers,
    style: param.style ?? DEFAULT_STREET_IMAGERY_STYLE,
    date: param.date ?? defaultDate,
    photoType: param.photoType,
    photo: param.photo,
    toggleProvider,
    setStyle,
    setDate,
    setPhotoType,
    setPhoto,
  }
}
