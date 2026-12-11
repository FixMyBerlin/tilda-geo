import type { NewChallengeType } from './schema'

export const defaultChallenge = {
  // The placeholders are filled from the task properties, see `src/server/maproulette/campaignTaskFeatures.server.ts`
  instruction:
    ' \n## Kontext {{osmIdentifier}} \n \n{{task_markdown}}\n\n(Letzte Aktualisierung der Daten: {{data_updated_at}})\n {{blank}}          {{blank}}                  {{blank}}',
  difficulty: 'normal',
} satisfies Partial<NewChallengeType>
