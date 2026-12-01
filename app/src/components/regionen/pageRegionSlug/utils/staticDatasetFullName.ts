type StaticDatasetTitleParts = { pretitle?: string | null; title: string; subtitle?: string | null }

/** One string for places without room for three lines: `Pretitle – Title (Subtitle)`. */
export const staticDatasetFullName = ({ pretitle, title, subtitle }: StaticDatasetTitleParts) =>
  [pretitle, title].filter(Boolean).join(' – ') + (subtitle ? ` (${subtitle})` : '')

/** Full name of a static dataset outside the sidebar; a style shows with its group, e.g. `Datensatz B – Standard`. */
export const regionDatasetFullName = ({
  styleGroup,
  ...config
}: StaticDatasetTitleParts & { styleGroup: StaticDatasetTitleParts | null }) =>
  styleGroup
    ? `${staticDatasetFullName(styleGroup)} – ${staticDatasetFullName(config)}`
    : staticDatasetFullName(config)
