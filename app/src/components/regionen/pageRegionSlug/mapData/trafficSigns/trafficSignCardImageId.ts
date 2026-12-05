import { z } from 'zod'

export const trafficSignCardImagePrefix = 'traffic-sign-card|'

const columnsSchema = z.array(z.object({ d: z.number().nullable(), s: z.string() })).min(1)

export type TrafficSignCardColumnInput = z.infer<typeof columnsSchema>[number]

export const isTrafficSignCardImageId = (id: string) => id.startsWith(trafficSignCardImagePrefix)

/** The `columns` JSON text of a sign position: one entry per facing direction, forward first. */
export const parseTrafficSignColumns = (value: unknown) => {
  if (typeof value !== 'string') return undefined
  let json: unknown
  try {
    json = JSON.parse(value)
  } catch {
    return undefined
  }
  const parsed = columnsSchema.safeParse(json)
  return parsed.success ? parsed.data : undefined
}

/** The payload is the `columns` JSON of the feature. */
export const parseTrafficSignCardImageId = (id: string) => {
  if (!isTrafficSignCardImageId(id)) return undefined
  return parseTrafficSignColumns(id.slice(trafficSignCardImagePrefix.length))
}
