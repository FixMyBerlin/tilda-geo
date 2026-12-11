import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { captureModalOpenOrigin } from '@/components/shared/motion/modalOpenOrigin'
import { toastSuccess } from '@/components/shared/toast/toastSuccess'
import {
  createSpaceFinderVariantFn,
  deleteSpaceFinderAreaFn,
  deleteSpaceFinderVariantFn,
  duplicateSpaceFinderVariantFn,
  updateSpaceFinderAreaFn,
  updateSpaceFinderVariantFn,
} from '@/server/space-finder/space-finder.functions'
import {
  spaceFinderAreaQueryOptions,
  spaceFinderAreasQueryOptions,
  spaceFinderVariantQueryOptions,
} from '@/server/space-finder/spaceFinderQueryOptions'
import { useRegionSlug } from '../../../regionUtils/useRegionSlug'
import { DEFAULT_FACTOR_TEMPLATE } from '../factors/spaceFinderDefaults'
import {
  latestSpaceFinderVariantId,
  type SpaceFinderAreasRow,
  type SpaceFinderSelectedVariant,
} from './spaceFinderCollectionOptions'

export type SpaceFinderNameModalKind = 'newVariant' | 'renameVariant' | 'renameArea'

type UseSpaceFinderCommandsInput = {
  areas: readonly SpaceFinderAreasRow[]
  selectedOption: SpaceFinderSelectedVariant | undefined
  /** Writes `space.key`. `undefined` clears the selection (e.g. the last Gebiet was deleted). */
  onSelect: (variantId: number | undefined) => void
}

/**
 * Variante/Gebiet create/rename/duplicate/delete commands, mirroring `useReviewListCommands`.
 * Unlike Prüflisten's single collection entity, this manages two levels: the Gebiet ⋯ menu in the
 * panel header acts on `selectedOption.areaId`, the Varianten ⋯ menu on `selectedOption.variantId`.
 * »Neue Variante« uses the name modal like »Neue Prüfliste«; »Neues Planungsgebiet« is not here —
 * it opens a ModePanel detail view (`space.new`) with its wizard.
 */
export const useSpaceFinderCommands = ({
  areas,
  selectedOption,
  onSelect,
}: UseSpaceFinderCommandsInput) => {
  const regionSlug = useRegionSlug()
  const queryClient = useQueryClient()
  const [nameModal, setNameModal] = useState<SpaceFinderNameModalKind | null>(null)

  const openNameModal = (kind: SpaceFinderNameModalKind, origin?: HTMLElement) => {
    if (origin) captureModalOpenOrigin(origin)
    setNameModal(kind)
  }
  const closeNameModal = () => setNameModal(null)

  const invalidateAreas = () =>
    queryClient.invalidateQueries(spaceFinderAreasQueryOptions(regionSlug))

  const renameVariant = useMutation({
    mutationFn: (title: string) => {
      if (!selectedOption) throw new Error('Keine Variante ausgewählt.')
      return updateSpaceFinderVariantFn({ data: { variantId: selectedOption.variantId, title } })
    },
    onSuccess: async () => {
      await invalidateAreas()
      if (selectedOption) {
        await queryClient.invalidateQueries(
          spaceFinderVariantQueryOptions(selectedOption.variantId),
        )
      }
    },
  })

  const renameArea = useMutation({
    mutationFn: (title: string) => {
      if (!selectedOption) throw new Error('Kein Planungsgebiet ausgewählt.')
      return updateSpaceFinderAreaFn({
        data: { areaId: selectedOption.areaId, title },
      })
    },
    onSuccess: async () => {
      await invalidateAreas()
      if (!selectedOption) return
      await queryClient.invalidateQueries(spaceFinderAreaQueryOptions(selectedOption.areaId))
      const area = areas.find((candidate) => candidate.id === selectedOption.areaId)
      await Promise.all(
        (area?.variants ?? []).map((variant) =>
          queryClient.invalidateQueries(spaceFinderVariantQueryOptions(variant.id)),
        ),
      )
    },
  })

  const createVariant = useMutation({
    mutationFn: (title: string) => {
      if (!selectedOption) throw new Error('Kein Planungsgebiet ausgewählt.')
      return createSpaceFinderVariantFn({
        data: { areaId: selectedOption.areaId, title, factorConfig: DEFAULT_FACTOR_TEMPLATE },
      })
    },
    onSuccess: async (created) => {
      await invalidateAreas()
      await queryClient.invalidateQueries(spaceFinderVariantQueryOptions(created.id))
      onSelect(created.id)
    },
  })

  const duplicateVariant = useMutation({
    mutationFn: (variantId: number) => duplicateSpaceFinderVariantFn({ data: { variantId } }),
    onSuccess: async (created) => {
      await invalidateAreas()
      await queryClient.invalidateQueries(spaceFinderVariantQueryOptions(created.id))
      toastSuccess('Variante dupliziert.')
      onSelect(created.id)
    },
  })

  const deleteVariant = useMutation({
    mutationFn: (variantId: number) => deleteSpaceFinderVariantFn({ data: { variantId } }),
    onSuccess: async (_result, variantId) => {
      await invalidateAreas()
      if (selectedOption?.variantId !== variantId) return
      const area = areas.find((a) => a.id === selectedOption.areaId)
      const remaining = area?.variants.filter((v) => v.id !== variantId) ?? []
      onSelect(remaining[0]?.id)
    },
  })

  const deleteArea = useMutation({
    mutationFn: (areaId: number) => deleteSpaceFinderAreaFn({ data: { areaId } }),
    onSuccess: async (_result, areaId) => {
      await invalidateAreas()
      if (selectedOption?.areaId !== areaId) return
      onSelect(latestSpaceFinderVariantId(areas.filter((a) => a.id !== areaId)))
    },
  })

  return {
    nameModal,
    openNameModal,
    closeNameModal,
    createVariant,
    renameVariant,
    renameArea,
    duplicateVariant,
    deleteVariant,
    deleteArea,
  }
}

export type SpaceFinderCommands = ReturnType<typeof useSpaceFinderCommands>
