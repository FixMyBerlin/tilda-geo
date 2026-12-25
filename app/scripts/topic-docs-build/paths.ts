import path from 'node:path'

const repoRoot = path.resolve(import.meta.dir, '../../..')
export const inputRoot = path.resolve(repoRoot, 'topic-docs')
export const outputRoot = path.resolve(repoRoot, 'app/src/data/generated/topicDocs')
/** In `processing/`, because its Docker image contains no other folder of the repo. */
export const featureHistoryIgnoredTagsPath = path.resolve(
  repoRoot,
  'processing/constants/featureHistoryIgnoredTags.gen.ts',
)
