import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import {
  AnimationSearchSchema,
  getAnimationData,
} from '@/server/api/radinfra/getAnimationData.server'
import { badRequestJson, notFoundJson } from '@/server/api/util/apiJsonResponses.server'
import { corsHeaders } from '@/server/api/util/cors'
import { extendBunRequestIdleTimeout } from '@/server/http/extendBunRequestIdleTimeout.server'

/** Public. For radinfra.de, not a general export: the lines are only a rough picture. */
export const Route = createFileRoute('/api/radinfra/animation')({
  ssr: false,
  server: {
    handlers: {
      GET: async ({ request }) => {
        const search = AnimationSearchSchema.safeParse(
          Object.fromEntries(new URL(request.url).searchParams),
        )
        if (!search.success) {
          return badRequestJson({ headers: corsHeaders, info: z.flattenError(search.error) })
        }

        // All of Germany takes a few seconds, with load on the server maybe more than the default of 10.
        extendBunRequestIdleTimeout(request, 60)

        const data = await getAnimationData(search.data)
        if (!data) return notFoundJson({ headers: corsHeaders })

        return Response.json(data, {
          // The data changes once a night.
          headers: { ...corsHeaders, 'Cache-Control': 'public, max-age=3600' },
        })
      },
    },
  },
})
