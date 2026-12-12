import { parseArgs, styleText } from 'node:util'
import { z } from 'zod'
import type { CampaignMaprouletteType } from '@/data/radinfra-de/schema/campaignsSchema.js'
import { CampaignMaprouletteSchema } from '@/data/radinfra-de/schema/campaignsSchema.js'
import { campaigns } from '../../src/data/radinfra-de/campaigns'
import { buildHashtags } from '../../src/data/radinfra-de/utils/buildHashtags'
import { getValidatedEnv, maprouletteSchema } from '../shared/env'
import { defaultChallenge } from './default.const'
import type { ChallengePatchType, NewChallengeType } from './schema'
import { ChallengePatchSchema, NewChallengeSchema } from './schema'
import { maprouletteChallengeUrl } from './utils/maprouletteChallengeUrl'

const API_URL = 'https://maproulette.org/api/v3'

// https://bun.sh/guides/process/argv
const { values } = parseArgs({
  args: Bun.argv,
  options: {
    filter: { type: 'string' },
    'dry-run': { type: 'boolean' },
    publish: { type: 'boolean' },
  },
  strict: true,
  allowPositionals: true,
})
const dryRun = values['dry-run'] === true
const publish = values.publish === true
const token = dryRun ? '' : getValidatedEnv(maprouletteSchema).MAPROULETTE_TOKEN

function dataNewChallenge({ id, ...astroCampaignData }: CampaignMaprouletteType) {
  const hashtags = buildHashtags(id, astroCampaignData.category, true)
  const challengeData: NewChallengeType = {
    ...defaultChallenge,
    name: astroCampaignData.title,
    description: astroCampaignData.description,
    changeset_comment: `${astroCampaignData.maprouletteChallenge.checkinComment}  ${hashtags.join(' ')}`,
    changeset_source: astroCampaignData.maprouletteChallenge.checkinSource,
    info_url: `https://radinfra.de/kampagnen/${id}/`,
  }
  return NewChallengeSchema.parse(challengeData)
}

function dataChallengePatch(campaign: CampaignMaprouletteType) {
  const challengeData: ChallengePatchType = {
    ...dataNewChallenge(campaign),
    // New challenges start unlisted; `--publish` lists them once their tasks are uploaded
    ...(publish ? { visibility: 'public' as const } : {}),
    // Older challenges point to a remote GeoJSON URL that we do not serve; our tasks come from the upload
    metadata: { 'maproulette.org/remote_geojson_url': null },
  }
  return ChallengePatchSchema.parse(challengeData)
}

async function request(method: 'POST' | 'PATCH', path: string, body: unknown) {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    const error = `Failed to ${method} ${path}: ${response.status} ${response.statusText}`
    console.error(error, await response.text())
    throw new Error(error)
  }
  return response.json()
}

async function main(filter: string | undefined) {
  let failed = 0
  for await (const campaign of campaigns) {
    // SKIP WHEN MR OFF
    if (campaign.maprouletteChallenge.enabled === false) {
      console.log('\t', styleText('gray', '↷ SKIP'), campaign.id, '(No MapRoulette)')
      continue
    }

    // SKIP BY FILTER PARAM
    const skip = filter ? !campaign.id.includes(filter) : false
    const logPrefix = skip ? styleText('yellow', '↷ SKIP') : styleText('green', '✎ PROCESS')
    console.log('\t', logPrefix, campaign.id)
    if (skip) continue

    // ACTION
    const saveParsed = CampaignMaprouletteSchema.parse(campaign)
    const challengeId = saveParsed.maprouletteChallenge.id

    if (!challengeId) {
      const data = dataNewChallenge(saveParsed)
      if (dryRun) {
        console.log('\t\t', styleText('blue', 'Dry run: CREATE'), JSON.stringify(data))
        continue
      }
      try {
        const challenge = z
          .object({ id: z.number() })
          .parse(await request('POST', '/challenges', data))
        console.log('\t\t', 'CREATED campaign', maprouletteChallengeUrl(challenge.id))
        console.log(
          '\t\t',
          `NOW UPDATE campaign ${saveParsed.id} with MapRoulette ID`,
          challenge.id,
        )
      } catch {
        failed++
      }
      continue
    }

    const data = dataChallengePatch(saveParsed)
    if (dryRun) {
      console.log('\t\t', styleText('blue', `Dry run: UPDATE ${challengeId}`), JSON.stringify(data))
      continue
    }
    try {
      await request('PATCH', `/challenges/${challengeId}`, data)
      console.log('\t\t', 'UPDATED campaign', maprouletteChallengeUrl(challengeId))
    } catch {
      failed++
    }
  }
  if (failed > 0) {
    console.error(styleText('red', `${failed} request(s) failed, see above`))
    process.exit(1)
  }
}

console.log(
  'STARTING MaprouletteCreate',
  values.filter ? `–${styleText('yellow', ` using filter "${values.filter}"`)}` : '',
  dryRun ? `–${styleText('yellow', ' dry run, nothing is sent')}` : '',
  publish ? `–${styleText('yellow', ' lists the challenges')}` : '',
)
main(values.filter)
