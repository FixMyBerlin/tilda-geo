type Props = {
  color?: string
  size?: number
} & React.SVGProps<SVGSVGElement>

export const LegendIconSignCard = ({ color = 'black', size = 14, ...props }: Props) => {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden={true}
    >
      <rect x="2" y="0.5" width="10" height="10" rx="2" fill="white" stroke="#9ca3af" />
      <circle cx="7" cy="3.5" r="2" fill={color} />
      <circle cx="7" cy="7.5" r="2" fill={color} />
      <path d="M5.5 10.5 L8.5 10.5 L7 13 Z" fill="#9ca3af" />
    </svg>
  )
}
