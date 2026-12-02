/**
 * The path to the directory containing downloaded OSM files.
 */
export const OSM_DOWNLOAD_DIR = '/data/downloads'

export const OSM_PBFS_CACHE_DIR = '/osm-pbfs' // dev only, see docker-compose.override.yml

/**
 * Marker next to a downloaded PBF: `utils/applyOsmChanges.ts` applied OSM changes that no processing run used yet.
 */
export const replicationMarkerPath = (pbfPath: string) => `${pbfPath}.replication`

/**
 * The path to the directory containing filtered OSM files.
 */
export const OSM_FILTERED_DIR = '/data/filtered'

/**
 * The path to the directory containing persistent data. E.g. directory hashes.
 */
export const HASH_DIR = '/data/hashes'

/**
 * The path to the directory containing the OSMIUM filter.
 */
export const OSMIUM_FILTER_EXPRESSIONS_DIR = '/processing/filter/osmiumTagFilter'
export const OSMIUM_FILTER_BBOX_DIR = '/processing/filter/osmiumBboxFilter'

/**
 * The path to the directory containing the topics.
 */
export const TOPIC_DIR = '/processing/topics'

/**
 * The path to the directory containing configuration data.
 */
export const CONSTANTS_DIR = '/processing/constants'

/**
 * The path to the directory containing dataTable information.
 */
export const DATA_TABLE_DIR = '/processing/dataTables'

/**
 * Nightly osmium tag-filter output (full region, from regional download).
 * Filter expressions: filter-expressions-nightly.txt
 */
export const NIGHTLY_FILTERED_FILE = `nightly_filtered.osm.pbf`

/**
 * Bbox clip of {@link NIGHTLY_FILTERED_FILE} when PROCESS_ONLY_BBOX is active.
 * Applied once globally in index.ts before nightly topics run.
 */
export const NIGHTLY_BBOX_FILTERED_FILE = `nightly_bbox_extracted.osm.pbf`

/**
 * Weekend osmium tag-filter output (full region, from regional download).
 * Filter expressions: filter-expressions-weekend.txt
 */
export const WEEKEND_FILTERED_FILE = `weekend_filtered.osm.pbf`

/**
 * Bbox clip of {@link WEEKEND_FILTERED_FILE} when PROCESS_ONLY_BBOX is active.
 * Applied per weekend topic in resolveTopicInputFile (nightly global bbox is already in index.ts).
 */
export const WEEKEND_BBOX_FILTERED_FILE = `weekend_bbox_extracted.osm.pbf`

/**
 * The path to save auto generated types to.
 */
export const TYPES_DIR = '/data/processingTypes'

/**
 * The path to save data for pseudoTags in.
 */
export const PSEUDO_TAGS_DATA = '/data/pseudoTagsData'
