import { ArrowTopRightOnSquareIcon } from '@heroicons/react/16/solid'

/** A small link icon to the element an entry stands for, next to the entry. */
export const TagsTableOsmLink = ({ href }: { href: string }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    title="In OpenStreetMap öffnen"
    aria-label="In OpenStreetMap öffnen"
    className="flex shrink-0 rounded-sm px-1 py-0.5 text-gray-300 hover:text-gray-700 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-yellow-500"
  >
    <span className="flex h-lh items-center">
      <ArrowTopRightOnSquareIcon aria-hidden className="size-3.5" />
    </span>
  </a>
)
