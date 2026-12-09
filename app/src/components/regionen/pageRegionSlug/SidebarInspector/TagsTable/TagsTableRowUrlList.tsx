import { Link } from '@/components/shared/links/Link'
import { shortUrlLabel } from './utils/urlValues'

type Props = { urls: string[] }

const UrlLink = ({ href }: { href: string }) => (
  <Link blank href={href} title={href}>
    {shortUrlLabel(href)}
  </Link>
)

export const TagsTableRowUrlList = ({ urls }: Props) => {
  if (urls.length === 1) return <UrlLink href={urls[0]!} />

  return (
    <ul className="list-disc pl-3">
      {urls.map((href, index) => (
        // URLs can repeat inside one value, so the index keeps the keys unique.
        <li key={`${index}-${href}`}>
          <UrlLink href={href} />
        </li>
      ))}
    </ul>
  )
}
