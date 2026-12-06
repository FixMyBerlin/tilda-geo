import path from 'node:path'
import { $, Glob } from 'bun'

// Topics whose output can differ between `rev` and the working tree (the code processing runs).
// A topic counts as affected when a changed file lies in its folder, or when one of its Lua files
// requires a changed module (transitively, e.g. parking → topics.roads_bikelanes.roads.*).
// Any other change under processing/ (utils, steps, constants, SQL helpers, …) or to the processing
// image/compose setup affects every topic.

const PATHSPEC = ['processing', 'processing.Dockerfile', 'docker-compose*.yml']
const IGNORED = [/\.md$/, /\/__tests__\//, /\.test\.lua$/]
const REQUIRE = /require\s*\(?\s*['"](topics\.[\w.]+)['"]/g
// Table reads across topics: roads_bikelanes reads landcover's `_settlement_areas` (settlement area pseudo-tags)
const READS_FROM: Record<string, string[]> = { landcover: ['roads_bikelanes'] }

const moduleOf = (file: string) =>
  file
    .replace(/^processing\//, '')
    .replace(/\.lua$/, '')
    .replaceAll('/', '.')

export async function topicsChangedSince(repoRoot: string, rev: string, topicIds: string[]) {
  const diff = await $`git -C ${repoRoot} diff --name-only --no-renames ${rev} -- ${PATHSPEC}`
    .nothrow()
    .quiet()
  if (diff.exitCode !== 0) {
    console.error(`--topics-changed-since: ${diff.stderr.toString().trim()}`)
    process.exit(1)
  }
  const untracked = await $`git -C ${repoRoot} ls-files --others --exclude-standard -- ${PATHSPEC}`
    .quiet()
    .text()
  const changed = [...new Set([...diff.text().split('\n'), ...untracked.split('\n')])]
    .filter(Boolean)
    .filter((f) => !IGNORED.some((re) => re.test(f)))

  const reasons: string[] = []
  const affected = new Set<string>()
  const changedModules = new Set<string>()
  for (const file of changed) {
    const [, dir] = file.match(/^processing\/topics\/([^/]+)\//) ?? []
    if (dir && file.endsWith('.lua')) {
      changedModules.add(moduleOf(file))
    } else if (dir && topicIds.includes(dir)) {
      affected.add(dir)
      reasons.push(`${dir}: ${file}`)
    } else {
      reasons.push(`all topics: ${file}`)
      return { topics: [...topicIds].sort(), reasons }
    }
  }

  // Require graph over all Lua modules under processing/topics
  const requires = new Map<string, string[]>()
  for await (const rel of new Glob('processing/topics/**/*.lua').scan(repoRoot)) {
    if (IGNORED.some((re) => re.test(rel))) continue
    const text = await Bun.file(path.join(repoRoot, rel)).text()
    requires.set(
      moduleOf(rel),
      [...text.matchAll(REQUIRE)].map((m) => m[1] as string),
    )
  }

  for (const topic of topicIds) {
    const seen = new Set<string>()
    const queue = [...requires.keys()].filter((m) => m.startsWith(`topics.${topic}.`))
    // Changed modules inside the topic folder count even when nothing requires them (deleted or unused files)
    queue.push(...[...changedModules].filter((m) => m.startsWith(`topics.${topic}.`)))
    while (queue.length) {
      const m = queue.pop() as string
      if (seen.has(m)) continue
      seen.add(m)
      if (changedModules.has(m)) {
        affected.add(topic)
        reasons.push(`${topic}: ${m}`)
        break
      }
      queue.push(...(requires.get(m) ?? []))
    }
  }

  for (const [source, readers] of Object.entries(READS_FROM)) {
    if (!affected.has(source)) continue
    for (const reader of readers) {
      if (affected.has(reader) || !topicIds.includes(reader)) continue
      affected.add(reader)
      reasons.push(`${reader}: reads tables of ${source}`)
    }
  }

  return { topics: [...affected].sort(), reasons }
}
