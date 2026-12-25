import { runAfterthoughts } from './steps/afterthoughts'
import { clearCache, updateCache } from './steps/cache'
import { downloadFile, updateFile } from './steps/download'
import { triggerPrivateApi } from './steps/externalTriggers'
import { globalBboxFilter, nightlyTagFilter } from './steps/filter'
import { generateTypes } from './steps/generateTypes'
import { initialize } from './steps/initialize'
import { createProcessingEntry, updateProcessingEntry } from './steps/metadata'
import { processTopics } from './steps/processTopics'
import { buildPseudoTagsFile } from './topics/roads_bikelanes/pseudo_tags/buildPseudoTagsFile'
import { berlinTimeString } from './utils/berlinTime'
import { isDev } from './utils/isDev'
import { logPadded, logTileInfo } from './utils/logging'
import { logProcessingStartupContext } from './utils/logStartupContext'

async function main() {
  let topicsStarted = false
  try {
    logPadded('Processing', berlinTimeString(new Date()))

    await logProcessingStartupContext()
    await initialize()

    // Create processing entry at the start
    const processingId = await createProcessingEntry()

    logPadded('Processing: Download', berlinTimeString(new Date()))
    let { fileName, fileChanged } = await downloadFile()
    if (await updateFile(fileName)) fileChanged = true
    const sourceFileName = fileName

    logPadded('Processing: Filter', berlinTimeString(new Date()))
    // nightlyTagFilter may regenerate the filtered PBF; filterRegenerated triggers bbox clip regen.
    // fileChanged stays tied to the download and the OSM changes update — filter regeneration does not affect diffing.
    const nightlyFilter = await nightlyTagFilter(fileName, fileChanged)
    fileName = nightlyFilter.fileName
    const nightlyFilterRegenerated = nightlyFilter.filterRegenerated

    // globalBboxFilter may regenerate the bbox clip when active; fileChanged stays tied to the download and the OSM changes update.
    // Filter regeneration does not affect diffing logic — filtered data can still be diffed.
    const globalBboxFilterResponse = await globalBboxFilter(
      fileName,
      fileChanged,
      nightlyFilterRegenerated,
    )
    if (globalBboxFilterResponse) fileName = globalBboxFilterResponse.fileName

    logPadded('Processing: Pseudo tags', berlinTimeString(new Date()))
    await buildPseudoTagsFile()
    Bun.gc(true) // Gives about 1 GB back before osm2pgsql starts

    const processingStartTime = Date.now()
    topicsStarted = true
    const ranTopics = await processTopics(fileName, fileChanged, processingId, sourceFileName)
    await generateTypes()
    const timeElapsed = Date.now() - processingStartTime

    logPadded('Processing: Finishing up', berlinTimeString(new Date()))

    // Update processing entry: mark main processing as complete, set status to 'postprocessing'
    await updateProcessingEntry(processingId, sourceFileName, timeElapsed)

    // Frontend: Registers sql functions (async, fire-and-forget)
    // Frontend: Trigger QA evaluation updates for all regions (async, fire-and-forget)
    console.log('Finishing up: Trigger async app init (sql functions) and qa update')
    triggerPrivateApi('post-processing-hook')
    triggerPrivateApi('post-processing-qa-update')

    // Record cache stats, delete cache and (frontend) trigger cache warming
    await updateCache(processingId)

    logTileInfo()
    await runAfterthoughts(processingId, fileChanged, ranTopics)
  } catch (error) {
    // This `catch` will only trigger if child functions are `await`ed AND file calls a `main()` function. Top level code does not work.
    console.error('[ERROR] Processing failed (catchall)', error)
    // Exit non-zero so `docker ps -a` shows the failure (the meta row stays 'processing').
    process.exitCode = 1
    // Topics fill the public tables directly, so the cache may hold tiles of half-filled tables.
    if (topicsStarted && !isDev) await clearCache()
  }
}

main()
