export type KaosToolIconId =
  | 'smart-farm'
  | 'smart-teleport'
  | 'craft-workshop'
  | 'crafter-recipes'
  | 'market'
  | 'calculators'
  | 'comparators'
  | 'drop-spoil'

interface KaosToolIconProps {
  toolId: KaosToolIconId
  name: string
  size?: number
  decorative?: boolean
  className?: string
}

const TOOL_ICON_MAP: Record<KaosToolIconId, string> = {
  'smart-farm': '/assets/icons-tools/smart-farm.webp?v=1',
  'smart-teleport': '/assets/icons-tools/smart-teleport.webp?v=1',
  'craft-workshop': '/assets/icons-tools/craft-workshop.webp?v=1',
  'crafter-recipes': '/assets/icons-tools/crafter-recipes.webp?v=1',
  market: '/assets/icons-tools/market.webp?v=1',
  calculators: '/assets/icons-tools/calculators.webp?v=1',
  comparators: '/assets/icons-tools/comparators.webp?v=1',
  'drop-spoil': '/assets/icons-tools/drop-spoil.webp?v=1',
}

export function KaosToolIcon({
  toolId,
  name,
  size = 36,
  decorative = false,
  className,
}: KaosToolIconProps) {
  return (
    <img
      src={TOOL_ICON_MAP[toolId]}
      alt={decorative ? '' : name}
      aria-hidden={decorative || undefined}
      width={size}
      height={size}
      loading="eager"
      decoding="async"
      className={className ? `kaos-tool-icon ${className}` : 'kaos-tool-icon'}
      style={{
        width: size,
        height: size,
        borderRadius: 6,
        objectFit: 'cover',
        display: 'block',
      }}
    />
  )
}
