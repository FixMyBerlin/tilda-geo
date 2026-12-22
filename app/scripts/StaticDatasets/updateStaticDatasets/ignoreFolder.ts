/** A region or dataset folder is skipped when its name starts with `_`. */
export function ignoreFolder(regionAndDatasetFolder: string) {
  return regionAndDatasetFolder.split('/').some((folder) => folder.startsWith('_'))
}
