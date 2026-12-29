import { twJoin } from 'tailwind-merge'
import { AdminDescriptionList } from '@/components/admin/AdminDescriptionList'
import { AdminTable, adminTableClasses } from '@/components/admin/AdminTable'
import type { TileCacheStats } from '@/server/processing/schemas'

const numberFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 })
const formatMegabytes = (bytes: number) => `${numberFormat.format(bytes / 1024 / 1024)} MB`

const toRows = (counts: TileCacheStats['by_zoom']) =>
  Object.entries(counts).map(([name, count]) => ({ name, ...count }))

const CountTable = ({ label, rows }: { label: string; rows: TileCacheStats['areas'] }) => (
  <AdminTable header={[label, 'Kacheln', 'Größe']}>
    {rows.map(({ name, tiles, bytes }) => (
      <tr key={name}>
        <th scope="row" className={twJoin(adminTableClasses.thRow, 'break-all whitespace-normal')}>
          {name === 'unknown' ? 'Außerhalb der Kreise' : name}
        </th>
        <td className={adminTableClasses.td}>{numberFormat.format(tiles)}</td>
        <td className={adminTableClasses.td}>{formatMegabytes(bytes)}</td>
      </tr>
    ))}
  </AdminTable>
)

export const ProcessingTileCacheStats = ({ stats }: { stats: TileCacheStats | null }) => {
  if (!stats) return <p className="text-sm text-gray-500">Nicht erfasst</p>

  return (
    <div className="space-y-6">
      <AdminDescriptionList
        items={[
          {
            label: 'Gesamt',
            value: `${numberFormat.format(stats.total.tiles)} Kacheln, ${formatMegabytes(stats.total.bytes)}`,
          },
          { label: 'Davon leer', value: numberFormat.format(stats.empty_tiles) },
          {
            label: 'Formate',
            value: toRows(stats.by_format)
              .map(({ name, tiles }) => `${name.toUpperCase()}: ${numberFormat.format(tiles)}`)
              .join(', '),
          },
          ...(stats.complete
            ? []
            : [{ label: 'Hinweis', value: 'Unvollständig: Zeitlimit beim Auslesen erreicht' }]),
        ]}
      />
      <CountTable label="Zoom" rows={toRows(stats.by_zoom)} />
      <CountTable
        label="Kachel-Quelle"
        rows={toRows(stats.by_source).sort((a, b) => b.tiles - a.tiles)}
      />
      <CountTable label="Kreis (ab Zoom 12)" rows={stats.areas} />
    </div>
  )
}
