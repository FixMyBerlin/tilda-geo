import { createServerFn } from '@tanstack/react-start'
import type { z } from 'zod'
import { getOsmElementBbox, OsmElementSchema } from './queries/getOsmElementBbox.server'

export const getOsmElementBboxFn = createServerFn({ method: 'GET' })
  .validator((data: z.infer<typeof OsmElementSchema>) => OsmElementSchema.parse(data))
  .handler(async ({ data }) => getOsmElementBbox(data))
