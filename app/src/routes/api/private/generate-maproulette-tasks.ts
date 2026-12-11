import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { isProd } from '@/components/shared/utils/isEnv'
import { guardEndpoint } from '@/server/api/private/guardEndpoint'
import { rebuildCampaignTasks } from '@/server/maproulette/rebuildCampaignTasks.server'

const Schema = z.object({
  apiKey: z.string(),
})

export const Route = createFileRoute('/api/private/generate-maproulette-tasks')({
  ssr: false,
  server: {
    handlers: {
      GET: ({ request }) => {
        const { access, response } = guardEndpoint(request, Schema)
        if (access === false) return response

        // The challenges on maproulette.org are the real ones; only production data may replace their tasks
        if (!isProd) {
          return Response.json(
            { message: 'MapRoulette tasks are only uploaded on production' },
            { status: 409 },
          )
        }

        // Runs in the background; the counts per challenge are in the server log
        rebuildCampaignTasks(process.env.MAPROULETTE_TOKEN).catch((error) => {
          console.error('[MaprouletteRebuild] failed', error)
        })
        return Response.json({ message: 'TRIGGERED' }, { status: 200 })
      },
    },
  },
})
