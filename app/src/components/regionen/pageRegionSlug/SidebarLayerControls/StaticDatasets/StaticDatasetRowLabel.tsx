import { LockClosedIcon } from '@heroicons/react/20/solid'
import { twJoin } from 'tailwind-merge'

type Props = {
  pretitle?: string
  title: string
  subtitle?: string
  /** Pretitle and subtitle shrink to one line each until the row is selected. */
  selected: boolean
  isPublic: boolean
}

/** Pretitle, title and subtitle of a sidebar row; the lock icon sits next to the title. */
export const StaticDatasetRowLabel = ({ pretitle, title, subtitle, selected, isPublic }: Props) => (
  <>
    {pretitle && (
      <span
        className={twJoin(
          'block text-[11px] leading-[13px] font-medium text-gray-500',
          !selected && 'truncate',
        )}
      >
        {pretitle}
      </span>
    )}
    <span className="flex justify-between gap-1 font-medium">
      <span>{title}</span>
      {!isPublic && (
        <LockClosedIcon
          className="size-4 flex-none text-gray-400"
          title="Datensatz nur für angemeldete Nutzer:innen mit Rechten für die Region sichtbar."
        />
      )}
    </span>
    {subtitle && (
      <span
        className={twJoin(
          'block text-xs leading-[14px] font-normal text-gray-500',
          !selected && 'truncate',
        )}
      >
        {subtitle}
      </span>
    )}
  </>
)
