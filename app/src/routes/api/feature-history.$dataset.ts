import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import {
  featureHistoryDatasets,
  getFeatureHistoryChanges,
} from '@/server/api/feature-history/getFeatureHistoryChanges.server'
import { compareApiKeyTimingSafe } from '@/server/api/util/checkApiKey.server'
import { bearerToken } from '@/server/auth/externalSession.server'

const RequestSchema = z.object({
  dataset: z.enum(featureHistoryDatasets),
  month: z.string().refine((month) => z.iso.date().safeParse(`${month}-01`).success),
})

export const Route = createFileRoute('/api/feature-history/$dataset')({
  ssr: false,
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        if (!compareApiKeyTimingSafe(bearerToken(request), process.env.FEATURE_HISTORY_API_KEY)) {
          return Response.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const parsed = RequestSchema.safeParse({
          dataset: params.dataset,
          month: new URL(request.url).searchParams.get('month'),
        })
        if (!parsed.success) {
          return Response.json(
            {
              error: `Use /api/feature-history/<${featureHistoryDatasets.join('|')}>?month=YYYY-MM`,
            },
            { status: 400 },
          )
        }

        try {
          const { dataset, month } = parsed.data
          return Response.json(await getFeatureHistoryChanges(dataset, month))
        } catch (error) {
          console.error(error) // Logfile
          return Response.json({ error: 'Internal Server Error' }, { status: 500 })
        }
      },
    },
  },
})
