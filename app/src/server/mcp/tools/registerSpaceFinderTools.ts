import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import turfBbox from '@turf/bbox'
import { z } from 'zod'
import { currentUrlVersion } from '@/components/regionen/pageRegionSlug/hooks/useQueryState/useCategoriesConfig/migrateUrl'
import {
  DEFAULT_FACTOR_TEMPLATE,
  SPACE_FINDER_USE_CASES,
} from '@/components/regionen/pageRegionSlug/modes/spaceFinder/factors/spaceFinderDefaults'
import { MAX_STUDY_AREA_KM2, studyAreaSizeKm2 } from '@/lib/spaceFinderStudyAreaLimit'
import { StoredUserDatasetsSchema, type UserDataset } from '@/lib/spaceFinderUserGeojson'
import type { AdminApiCaller } from '@/server/auth/memberCaller.server'
import { extendBunRequestIdleTimeout } from '@/server/http/extendBunRequestIdleTimeout.server'
import { run } from '@/server/mcp/mcpToolResult'
import {
  applyFactorConfigPatch,
  FactorConfigPatchSchema,
} from '@/server/space-finder/factorConfigPatch'
import {
  CreateAreaInput,
  createSpaceFinderArea,
} from '@/server/space-finder/mutations/createSpaceFinderArea.server'
import {
  CreateVariantInput,
  createSpaceFinderVariant,
} from '@/server/space-finder/mutations/createSpaceFinderVariant.server'
import { runSpaceFinderVariant } from '@/server/space-finder/mutations/runSpaceFinderVariant.server'
import {
  UpdateAreaInput,
  updateSpaceFinderArea,
} from '@/server/space-finder/mutations/updateSpaceFinderArea.server'
import {
  UpdateVariantInput,
  updateSpaceFinderVariant,
} from '@/server/space-finder/mutations/updateSpaceFinderVariant.server'
import {
  BoundarySearchInput,
  getAdminBoundaries,
} from '@/server/space-finder/queries/getAdminBoundaries.server'
import { getBoundaryGeom } from '@/server/space-finder/queries/getBoundaryGeom.server'
import { getSpaceFinderArea } from '@/server/space-finder/queries/getSpaceFinderArea.server'
import { getSpaceFinderAreas } from '@/server/space-finder/queries/getSpaceFinderAreas.server'
import { getSpaceFinderVariant } from '@/server/space-finder/queries/getSpaceFinderVariant.server'
import {
  SpaceFinderUseCaseSchema,
  spaceFinderTitleSchema,
} from '@/server/space-finder/spaceFinderFormSchemas'
import { searchParamsRegistry } from '@/shared/regionen/searchParamsRegistry'
import { routerSearch } from '@/shared/routing/routerSearch'
import { idInput, regionSlugInput } from './mcpToolInputs'

const MAX_LISTED_RUNS = 5

const areaIdInput = idInput.describe('Id of the Planungsgebiet (see space_finder_areas_list).')
const variantIdInput = idInput.describe('Id of the Variante (see space_finder_areas_list).')

// Only the outer shape: the geometry is validated by the save functions. Their schemas use
// transforms, which the JSON schema of a tool cannot express well.
const geojsonInput = z.looseObject({ type: z.string() })

const studyAreaInputs = {
  studyArea: geojsonInput
    .optional()
    .describe(
      `GeoJSON (WGS84) with exactly one Polygon or MultiPolygon, at most ${MAX_STUDY_AREA_KM2} km².`,
    ),
  boundaryId: z
    .string()
    .min(1)
    .optional()
    .describe(
      'Instead of studyArea: id of an administrative boundary (space_finder_boundaries_list).',
    ),
}

const userDatasetInput = z.strictObject({
  id: z.string().describe('Freely chosen, unique in the area: A–Z a–z 0–9 _ -, at most 32.'),
  name: z.string(),
  mode: z.enum(['bonus', 'penalty', 'exclude_inside', 'exclude_outside']),
  geojson: geojsonInput
    .optional()
    .describe('Points, lines or polygons (WGS84). On update omit it to keep the stored geometry.'),
})

const factorConfigDescription =
  'factorConfig holds only the fields to change. weights: the criteria (w_cyclepath, w_transit, ' +
  'w_slope; 0–1 in steps of 0.1) form a weighted average, so only their ratio counts; all other ' +
  'weights are modifiers (0–0.5 in steps of 0.05) that add or subtract up to weight × 100 points. ' +
  '0 switches a factor off. w_vegetation and w_platz follow vegetation_direction / ' +
  'platz_direction. w_tempo30 has no effect together with exclude_carriageways. w_parken, ' +
  'w_intersection and w_fussgaengerzone need parking data in the area (parkingDataAvailable of ' +
  'space_finder_variants_get). min_score_threshold: score from which a hexagon counts for the ' +
  'area search; min_area_m2: its minimum size. Unknown keys are rejected.'

const templateDescription = `Omit factorConfig to create the Variante with the default factors of the UI; fields omitted in it get these defaults too: ${JSON.stringify(
  DEFAULT_FACTOR_TEMPLATE,
)}.`

const variantUrl = (origin: string, regionSlug: string, variantId: number) =>
  `${origin}/regionen/${regionSlug}/flaechenfinder${routerSearch.stringify({
    [searchParamsRegistry.space]: { key: variantId },
    v: currentUrlVersion,
  })}`

/** Dataset geometries can be many MB, so the tools only return what is needed to refer to one. */
const summarizeUserDatasets = (datasets: UserDataset[]) =>
  datasets.map(({ id, name, mode, geojson }) => ({
    id,
    name,
    mode,
    featureCount: geojson.features.length,
  }))

/** Flächenfinder: Planungsgebiete, Varianten and their factors — the same functions the region UI calls. */
export function registerSpaceFinderTools(
  server: McpServer,
  caller: AdminApiCaller,
  { origin, request }: { origin: string; request: Request },
) {
  // Reading a Variante or saving an area computes missing census figures first; for a large area
  // that can take longer than Bun's idle timeout.
  const keepConnectionOpen = () => extendBunRequestIdleTimeout(request, 0)

  const resolveStudyArea = async (
    regionSlug: string,
    { studyArea, boundaryId }: { studyArea?: unknown; boundaryId?: string },
  ) => {
    if (studyArea !== undefined && boundaryId !== undefined) {
      throw new Error('Pass either studyArea or boundaryId, not both.')
    }
    return boundaryId === undefined
      ? studyArea
      : getBoundaryGeom({ regionSlug, boundaryId }, caller)
  }

  const readVariant = async (variantId: number) => {
    const variant = await getSpaceFinderVariant({ variantId }, caller)
    const {
      study_area: _studyArea,
      user_datasets: _userDatasets,
      use_case: _useCase,
      area_size_m2: _areaSize,
      ...factorConfig
    } = variant.factorConfig
    return {
      id: variant.id,
      title: variant.title,
      description: variant.description,
      url: variantUrl(origin, variant.area.region.slug, variant.id),
      area: {
        id: variant.area.id,
        title: variant.area.title,
        regionSlug: variant.area.region.slug,
        userDatasets: summarizeUserDatasets(variant.area.userDatasets),
      },
      factorConfig,
      parkingDataAvailable: variant.parkingDataAvailable,
      currentRunId: variant.currentRunId,
      latestJob: variant.jobs[0] ?? null,
      runs: variant.runs
        .slice(0, MAX_LISTED_RUNS)
        .map(({ factorConfigSnapshot: _snapshot, ...rest }) => rest),
    }
  }

  server.registerTool(
    'space_finder_boundaries_list',
    {
      description:
        'Search administrative boundaries (admin_level 8–10) of a region by name; pass an id as ' +
        `boundaryId when creating a Planungsgebiet. Returns at most 20 (hasMore). Many ` +
        `municipalities are larger than the limit of ${MAX_STUDY_AREA_KM2} km²; use a district then.`,
      inputSchema: { regionSlug: regionSlugInput, query: BoundarySearchInput.shape.query },
    },
    (args) => run(() => getAdminBoundaries(args, caller)),
  )

  server.registerTool(
    'space_finder_areas_list',
    {
      description:
        'List the Planungsgebiete of a region, newest first, with their Varianten and the state ' +
        'of the latest job and run. The region needs spaceFinderEnabled (see regions_update).',
      inputSchema: { regionSlug: regionSlugInput },
    },
    (args) => run(() => getSpaceFinderAreas(args, caller)),
  )

  server.registerTool(
    'space_finder_areas_get',
    {
      description:
        'Get one Planungsgebiet with size, bbox, use case, "Eigene Daten" datasets (without their ' +
        'geometry), census figures and Varianten. includeGeometry adds the studyArea GeoJSON.',
      inputSchema: { areaId: areaIdInput, includeGeometry: z.boolean().optional() },
    },
    ({ areaId, includeGeometry }) =>
      run(async () => {
        const { studyArea, userDatasets, region, ...area } = await getSpaceFinderArea(
          { areaId },
          caller,
        )
        const geometry = studyArea as unknown as GeoJSON.Polygon | GeoJSON.MultiPolygon
        return {
          ...area,
          regionSlug: region.slug,
          sizeKm2: Math.round(studyAreaSizeKm2(geometry) * 100) / 100,
          bbox: turfBbox(geometry),
          userDatasets: summarizeUserDatasets(StoredUserDatasetsSchema.parse(userDatasets)),
          ...(includeGeometry && { studyArea: geometry }),
        }
      }),
  )

  server.registerTool(
    'space_finder_areas_create',
    {
      description:
        'Create a Planungsgebiet (Flächenfinder) and its first Variante. Pass studyArea or ' +
        'boundaryId. Does not start the calculation (space_finder_variants_run). useCase defaults ' +
        'to fahrradbox, areaSizeM2 (size of the wanted space) to the default of the use case. ' +
        'title names the Planungsgebiet, variantTitle its first Variante (default "Variante 1"); ' +
        'factorConfig is for that Variante too. Add more with space_finder_variants_create. ' +
        'userDatasets are the "Eigene Daten" of the Planungsgebiet: they apply to all its ' +
        'Varianten, each Variante sets the strength (eigendaten_weights, default 0.1). Returns { areaId, variantId, url }. ' +
        `${factorConfigDescription} ${templateDescription}`,
      inputSchema: {
        regionSlug: regionSlugInput,
        title: spaceFinderTitleSchema,
        ...studyAreaInputs,
        useCase: SpaceFinderUseCaseSchema.optional(),
        areaSizeM2: z.number().min(0).nullable().optional(),
        userDatasets: z.array(userDatasetInput).optional(),
        variantTitle: spaceFinderTitleSchema.optional(),
        factorConfig: FactorConfigPatchSchema.optional(),
      },
    },
    ({ studyArea, boundaryId, factorConfig = {}, useCase = 'fahrradbox', ...args }) =>
      run(async () => {
        keepConnectionOpen()
        const areaSizeM2 =
          args.areaSizeM2 === undefined
            ? (SPACE_FINDER_USE_CASES.find(({ key }) => key === useCase)?.defaultAreaM2 ?? null)
            : args.areaSizeM2
        const input = CreateAreaInput.parse({
          ...args,
          useCase,
          areaSizeM2,
          studyArea: await resolveStudyArea(args.regionSlug, { studyArea, boundaryId }),
          factorConfig: applyFactorConfigPatch(
            { ...DEFAULT_FACTOR_TEMPLATE, min_area_m2: areaSizeM2 },
            factorConfig,
            args.userDatasets ?? [],
          ),
        })
        const created = await createSpaceFinderArea(input, caller)
        return { ...created, url: variantUrl(origin, args.regionSlug, created.variantId) }
      }),
  )

  server.registerTool(
    'space_finder_areas_update',
    {
      description:
        'Update a Planungsgebiet; omitted fields stay. userDatasets replaces the whole list: ' +
        'datasets left out are removed together with their strength in every Variante. Any change ' +
        'except the title marks the existing results of all Varianten as outdated.',
      inputSchema: {
        areaId: areaIdInput,
        title: spaceFinderTitleSchema.optional(),
        ...studyAreaInputs,
        useCase: SpaceFinderUseCaseSchema.optional(),
        areaSizeM2: z.number().min(0).nullable().optional(),
        userDatasets: z.array(userDatasetInput).optional(),
      },
    },
    ({ studyArea, boundaryId, userDatasets, ...args }) =>
      run(async () => {
        keepConnectionOpen()
        const area = await getSpaceFinderArea({ areaId: args.areaId }, caller)
        const stored = StoredUserDatasetsSchema.parse(area.userDatasets)
        const nextStudyArea = await resolveStudyArea(area.region.slug, { studyArea, boundaryId })
        const input = UpdateAreaInput.parse({
          ...args,
          ...(nextStudyArea !== undefined && { studyArea: nextStudyArea }),
          ...(userDatasets && {
            userDatasets: userDatasets.map((dataset) => ({
              ...dataset,
              geojson: dataset.geojson ?? stored.find(({ id }) => id === dataset.id)?.geojson,
            })),
          }),
        })
        return updateSpaceFinderArea(input, caller)
      }),
  )

  server.registerTool(
    'space_finder_variants_get',
    {
      description:
        'Get one Variante: effective factorConfig, "Eigene Daten" datasets of its Planungsgebiet, ' +
        `latest job (status, errorMessage) and the last ${MAX_LISTED_RUNS} runs (status, hexCount, ` +
        'stale = factors or area changed since). bewohnerbedarf_saettigung_auto true means the ' +
        'saturation is the census suggestion of the area.',
      inputSchema: { variantId: variantIdInput },
    },
    ({ variantId }) =>
      run(() => {
        keepConnectionOpen()
        return readVariant(variantId)
      }),
  )

  server.registerTool(
    'space_finder_variants_create',
    {
      description:
        'Create a Variante in a Planungsgebiet (title default "Variante N"). It gets all "Eigene ' +
        'Daten" datasets of the Planungsgebiet. Does not start the calculation ' +
        '(space_finder_variants_run). Returns the Variante like space_finder_variants_get. ' +
        `${factorConfigDescription} ${templateDescription}`,
      inputSchema: {
        areaId: areaIdInput,
        title: spaceFinderTitleSchema.optional(),
        factorConfig: FactorConfigPatchSchema.optional(),
      },
    },
    ({ areaId, title, factorConfig = {} }) =>
      run(async () => {
        keepConnectionOpen()
        const area = await getSpaceFinderArea({ areaId }, caller)
        const input = CreateVariantInput.parse({
          areaId,
          title,
          factorConfig: applyFactorConfigPatch(
            DEFAULT_FACTOR_TEMPLATE,
            factorConfig,
            StoredUserDatasetsSchema.parse(area.userDatasets),
          ),
        })
        const created = await createSpaceFinderVariant(input, caller)
        return readVariant(created.id)
      }),
  )

  server.registerTool(
    'space_finder_variants_update',
    {
      description:
        'Update title, description or factors of a Variante; omitted fields and factors stay. ' +
        'Changed factors mark its result as outdated until the next space_finder_variants_run. ' +
        `Returns the Variante like space_finder_variants_get. ${factorConfigDescription}`,
      inputSchema: {
        variantId: variantIdInput,
        title: spaceFinderTitleSchema.optional(),
        description: z.string().optional(),
        factorConfig: FactorConfigPatchSchema.optional(),
      },
    },
    ({ factorConfig, ...args }) =>
      run(async () => {
        keepConnectionOpen()
        const variant = await getSpaceFinderVariant({ variantId: args.variantId }, caller)
        const input = UpdateVariantInput.parse({
          ...args,
          ...(factorConfig && {
            factorConfig: applyFactorConfigPatch(
              variant.factorConfig,
              factorConfig,
              variant.area.userDatasets,
            ),
            // Saving factors keeps the stored minimum size, it has its own field.
            minAreaM2: factorConfig.min_area_m2,
          }),
        })
        await updateSpaceFinderVariant(input, caller)
        return readVariant(args.variantId)
      }),
  )

  server.registerTool(
    'space_finder_variants_run',
    {
      description:
        'Queue the calculation of a Variante for the space-finder-worker; the new result replaces ' +
        'the one on the map for all members. Returns { id, status } of the job; check it with ' +
        'space_finder_variants_get (latestJob). Rejected while a job is queued or running.',
      inputSchema: { variantId: variantIdInput },
    },
    ({ variantId }) =>
      run(async () => {
        keepConnectionOpen()
        const { jobs } = await getSpaceFinderVariant({ variantId }, caller)
        const status = jobs[0]?.status
        if (status === 'QUEUED' || status === 'RUNNING') {
          throw new Error(`Job ${jobs[0]?.id} of this Variante is already ${status}.`)
        }
        return runSpaceFinderVariant({ variantId }, caller)
      }),
  )
}
