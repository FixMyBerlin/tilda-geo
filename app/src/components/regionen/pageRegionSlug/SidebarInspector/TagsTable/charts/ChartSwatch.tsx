// One text line high, so the swatch centers on the first line at any text size
export const ChartSwatch = ({ color }: { color: string }) => (
  <span className="flex h-[1lh] shrink-0 items-center">
    <span className="size-2 rounded-sm" style={{ backgroundColor: color }} />
  </span>
)
