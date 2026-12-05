import { z } from 'zod'

const lng = z.number().min(-180).max(180)
const lat = z.number().min(-90).max(90)

/** WGS84 [west, south, east, north]; west < east and south < north. */
export const bboxSchema = z
  .tuple([lng, lat, lng, lat])
  .refine(([west, south, east, north]) => west < east && south < north, {
    message: 'west must be < east and south < north',
  })
