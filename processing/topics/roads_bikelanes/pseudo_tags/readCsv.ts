import Papa from 'papaparse'

/** Returns one object per row. A missing or broken CSV is logged and returns no rows. */
export async function readCsv<Column extends string>(path: string, columns: Column[]) {
  try {
    const { data, errors, meta } = Papa.parse<Record<Column, string>>(await Bun.file(path).text(), {
      header: true,
      delimiter: ',',
      skipEmptyLines: true,
    })
    const missingColumns = columns.filter((column) => !meta.fields?.includes(column))
    if (missingColumns.length > 0) throw new Error(`Columns missing: ${missingColumns.join(', ')}`)
    if (errors[0]) throw new Error(errors[0].message)
    return data
  } catch (error) {
    console.error(`[CSV] ERROR: Continuing without ${path}. ${error}`)
    return []
  }
}
