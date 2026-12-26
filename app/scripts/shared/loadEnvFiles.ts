import { existsSync } from 'node:fs'

/** Loads the files that exist, in this order. A variable that is already set keeps its value. */
export function loadEnvFiles(paths: string[]) {
  for (const path of paths) {
    if (existsSync(path)) process.loadEnvFile(path)
  }
}
