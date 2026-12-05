import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import type { z } from 'zod'
import {
  getMapFilterValueCounts,
  MapFilterValueCountsSchema,
} from './queries/getMapFilterValueCounts.server'

export const getMapFilterValueCountsFn = createServerFn({ method: 'GET' })
  .validator((data: z.infer<typeof MapFilterValueCountsSchema>) =>
    MapFilterValueCountsSchema.parse(data),
  )
  .handler(async ({ data }) => getMapFilterValueCounts(data, getRequestHeaders()))
