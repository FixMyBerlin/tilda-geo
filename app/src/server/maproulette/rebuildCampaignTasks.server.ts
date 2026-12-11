import { styleText } from 'node:util'
import { type TodoId, todoIds } from '@/data/processingTypes/todoId.generated.const'
import { campaigns } from '@/data/radinfra-de/campaigns'
import { maprouletteChallengeUrl } from '@/scripts/MaprouletteCreate/utils/maprouletteChallengeUrl'
import { campaignTaskFeatures, toNdjson } from './campaignTaskFeatures.server'
import { loadTagFixTaskFeatures, tagFixTodoId } from './tagFixes.server'
import { uploadChallengeTasks } from './uploadChallengeTasks'

const logPrefix = '[MaprouletteRebuild]'

const isTodoId = (id: string): id is TodoId => (todoIds as readonly string[]).includes(id)

/**
 * Replaces the tasks of every enabled MapRoulette challenge with the current todos of its campaign.
 * Reads the todos from this app's database, so only production holds the data the challenges need.
 */
export async function rebuildCampaignTasks(token: string) {
  console.log(logPrefix, 'START')

  for (const campaign of campaigns) {
    const challenge = campaign.maprouletteChallenge
    // A tag fix campaign takes its tasks from the todo of its rule
    const todoId =
      challenge.enabled && challenge.tagFix ? tagFixTodoId(challenge.tagFix) : campaign.id
    if (challenge.enabled === false || !challenge.id || !isTodoId(todoId)) {
      console.log('\t', logPrefix, styleText('white', '↷ SKIP'), campaign.id)
      continue
    }
    console.log(
      '\t',
      logPrefix,
      styleText('green', '✎ PROCESS'),
      campaign.id,
      styleText('gray', maprouletteChallengeUrl(challenge.id) ?? ''),
    )

    let ndjson: string
    try {
      const allFeatures = await campaignTaskFeatures(campaign.id, todoId)
      const features = challenge.tagFix
        ? await loadTagFixTaskFeatures(challenge.tagFix, allFeatures)
        : allFeatures
      // An empty upload would close every open task of the challenge
      if (features.length === 0) throw new Error(`No tasks for ${campaign.id}`)
      ndjson = toNdjson(features)
    } catch (error) {
      console.error('\t\t', logPrefix, styleText('red', 'Failed to load tasks'), error)
      continue
    }

    const result = await uploadChallengeTasks(challenge.id, ndjson, token)
    if (result.kind === 'unauthorized') {
      console.error(
        '\t\t',
        logPrefix,
        'MapRoulette API unauthorized — stopping rebuild loop (check MAPROULETTE_TOKEN).',
        result.detail,
      )
      break
    }
    if (result.kind === 'failed') {
      const msgError = styleText('red', 'Failed to upload tasks for challenge')
      console.error('\t\t', logPrefix, msgError, challenge.id, result.status, result.detail)
      continue
    }
    console.log(
      '\t\t',
      logPrefix,
      styleText('green', 'Rebuild finished'),
      campaign.id,
      typeof result.summary === 'string' ? result.summary : JSON.stringify(result.summary),
    )
  }
  console.log(logPrefix, 'DONE')
}
