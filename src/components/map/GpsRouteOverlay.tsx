/**
 * KAOS Animated GPS Polyline Overlay (Sections 14 & 15)
 * Renders true curved geodata polylines, progressive drawn trace, glowing luminous beacon,
 * directional chevrons, distinct walk/teleport/SOE/unverified segment styling,
 * Start Flag, Finish Pin, scale-aware waypoint clustering, and active NPC name badge.
 */
import { useMemo } from 'react'
import { ADEN_C6_CALIBRATION, worldToMapPercent, type AffineCalibration } from '../../lib/mapEngine'
import type { NavRouteResult, NavSegmentType } from '../../lib/navigation/navigationTypes'
import type { FlattenedRouteTrack, SampledGpsCursor } from '../../lib/navigation/routeAnimator'

export interface GpsRouteOverlayProps {
  route: NavRouteResult
  track: FlattenedRouteTrack
  cursor: SampledGpsCursor
  zoom: number
  calibration?: AffineCalibration
  activeWaypointIndex?: number
  onSelectWaypoint?: (index: number) => void
  reducedMotion?: boolean
  /** When false, renders ONLY waypoint markers & active label (no route polylines or beacon) */
  showRouteLines?: boolean
  /** When true (e.g. single NPC focused with GPS off), renders ONLY the active marker cleanly without clutter */
  focusedOnly?: boolean
}

const SEGMENT_COLORS: Record<NavSegmentType, { base: string; active: string; glow: string }> = {
  walk: { base: 'rgba(244, 201, 93, 0.72)', active: '#fde047', glow: 'rgba(244, 201, 93, 0.92)' },
  teleport: { base: 'rgba(56, 189, 248, 0.74)', active: '#7dd3fc', glow: 'rgba(125, 211, 252, 0.9)' },
  soe: { base: 'rgba(52, 211, 153, 0.74)', active: '#6ee7b7', glow: 'rgba(52, 211, 153, 0.9)' },
  unverified: { base: 'rgba(251, 146, 60, 0.75)', active: '#fb923c', glow: 'rgba(251, 146, 60, 0.85)' },
}

function pointsToSvgPath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return ''
  let d = `M ${(pts[0].x * 1000).toFixed(2)} ${(pts[0].y * 1000).toFixed(2)}`
  for (let i = 1; i < pts.length; i++) {
    d += ` L ${(pts[i].x * 1000).toFixed(2)} ${(pts[i].y * 1000).toFixed(2)}`
  }
  return d
}

export function GpsRouteOverlay({
  route,
  track,
  cursor,
  zoom,
  calibration = ADEN_C6_CALIBRATION,
  activeWaypointIndex,
  onSelectWaypoint,
  reducedMotion = false,
  showRouteLines = true,
  focusedOnly = false,
}: GpsRouteOverlayProps) {
  const invZoom = 1 / Math.max(0.85, Math.pow(zoom, 0.74))
  const strokeBase = 3.1 * invZoom
  const strokeActive = 4.6 * invZoom

  const segmentPaths = useMemo(() => {
    return track.segmentRanges.map((range) => {
      const seg = route.segments[range.segmentIndex]
      const slice = track.points.slice(range.startPointIndex, range.endPointIndex + 1)
      const pts = slice.map((p) => ({ x: p.mapX, y: p.mapY }))

      const chevrons: Array<{ x: number; y: number; deg: number }> = []
      if (slice.length >= 2) {
        const segLen = Math.max(1, range.endDist - range.startDist)
        const count = Math.min(6, Math.max(1, Math.floor(segLen / 14000)))
        for (let c = 1; c <= count; c++) {
          const targetD = range.startDist + (segLen * c) / (count + 1)
          const idx = slice.findIndex((p) => p.cumDist >= targetD)
          const i = idx > 0 ? idx : Math.min(slice.length - 1, 1)
          const p0 = slice[i - 1]
          const p1 = slice[i]
          if (p0 && p1) {
            const deg = (Math.atan2(p1.mapY - p0.mapY, p1.mapX - p0.mapX) * 180) / Math.PI
            chevrons.push({
              x: ((p0.mapX + p1.mapX) / 2) * 1000,
              y: ((p0.mapY + p1.mapY) / 2) * 1000,
              deg,
            })
          }
        }
      }

      const midPt = slice[Math.floor(slice.length / 2)] ?? slice[0]
      return { range, seg, d: pointsToSvgPath(pts), chevrons, midPt }
    })
  }, [route.segments, track])

  const progressivePaths = useMemo(() => {
    if (cursor.distanceTraveled <= 1) return []
    const groups: Array<{ type: NavSegmentType; pts: Array<{ x: number; y: number }> }> = []
    for (const pt of cursor.completedMapPoints) {
      const last = groups[groups.length - 1]
      if (!last || last.type !== pt.segmentType) {
        groups.push({ type: pt.segmentType, pts: [{ x: pt.x, y: pt.y }] })
      } else {
        last.pts.push({ x: pt.x, y: pt.y })
      }
    }
    return groups.map((g, idx) => ({
      key: `${g.type}-${idx}`,
      type: g.type,
      d: pointsToSvgPath(g.pts),
    }))
  }, [cursor.completedMapPoints, cursor.distanceTraveled])

  // Scale-aware waypoint clustering: shrinks as user zooms in so nearby town NPCs separate cleanly
  const groupedWaypoints = useMemo(() => {
    const mergeRadius = zoom >= 4.5 ? 0.0012 : 0.0055 / Math.max(1, zoom * 0.75)
    const clusters: Array<{
      key: string
      mapX: number
      mapY: number
      indices: number[]
      labels: string[]
      primaryLabel: string
      allCompleted: boolean
      hasActive: boolean
      isOrigin: boolean
      isDestination: boolean
    }> = []

    route.waypoints.forEach((wp, idx) => {
      const mp = worldToMapPercent(wp.worldX, wp.worldY, calibration)
      const hit = clusters.find(
        (c) => Math.hypot(c.mapX - mp.mapX, c.mapY - mp.mapY) < mergeRadius,
      )
      if (hit) {
        hit.indices.push(idx)
        hit.labels.push(wp.label)
        hit.allCompleted = hit.allCompleted && Boolean(wp.completed)
        if (idx === activeWaypointIndex) {
          hit.hasActive = true
          hit.primaryLabel = wp.label
        }
        hit.isOrigin = hit.isOrigin || idx === 0
        hit.isDestination = hit.isDestination || idx === route.waypoints.length - 1
      } else {
        clusters.push({
          key: `wp-cluster-${idx}-${wp.id}`,
          mapX: mp.mapX,
          mapY: mp.mapY,
          indices: [idx],
          labels: [wp.label],
          primaryLabel: wp.label,
          allCompleted: Boolean(wp.completed),
          hasActive: idx === activeWaypointIndex,
          isOrigin: idx === 0,
          isDestination: idx === route.waypoints.length - 1,
        })
      }
    })
    return clusters
  }, [route.waypoints, calibration, activeWaypointIndex, zoom])

  const beaconX = cursor.mapX * 1000
  const beaconY = cursor.mapY * 1000
  const headingDeg = (cursor.headingRad * 180) / Math.PI
  const activeColors = SEGMENT_COLORS[cursor.activeSegmentType]

  const visibleWaypoints = focusedOnly
    ? groupedWaypoints.filter((gw) => gw.hasActive)
    : groupedWaypoints

  return (
    <>
    <svg
      className="kaos-gps-overlay-svg"
      viewBox="0 0 1000 1000"
      preserveAspectRatio="none"
      data-testid="gps-route-overlay"
      data-route-id={route.id}
      data-progress={cursor.progress01.toFixed(4)}
      aria-label="Traçado animado do GPS KAOS"
    >
      <defs>
        <filter id="kaos-gps-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="kaos-beacon-glow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="4.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* 1. Base planned/remaining path per segment (always crisp & legible) */}
      {showRouteLines && (
        <g className="kaos-gps-base-layer">
        {segmentPaths.map(({ range, seg, d, chevrons }) => {
          const palette = SEGMENT_COLORS[seg.type]
          const isCompletedSeg = Boolean(seg.completed)
          const dashArray =
            seg.type === 'teleport'
              ? `${9 * invZoom} ${6 * invZoom}`
              : seg.type === 'soe'
                ? `${5 * invZoom} ${4 * invZoom} ${2 * invZoom} ${4 * invZoom}`
                : seg.type === 'unverified'
                  ? `${2.5 * invZoom} ${5 * invZoom}`
                  : undefined

          return (
            <g key={range.segmentId} data-segment-type={seg.type} data-segment-completed={isCompletedSeg ? 'true' : 'false'}>
              <path
                d={d}
                fill="none"
                stroke="rgba(7, 11, 20, 0.82)"
                strokeWidth={strokeBase + 2.4 * invZoom}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={dashArray}
              />
              <path
                d={d}
                fill="none"
                stroke={isCompletedSeg ? 'rgba(148, 163, 184, 0.45)' : palette.base}
                strokeWidth={strokeBase}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={dashArray}
              />
              {chevrons.map((ch, idx) => (
                <path
                  key={`${range.segmentId}-ch-${idx}`}
                  d={`M ${-3.2 * invZoom} ${-2.4 * invZoom} L ${2.6 * invZoom} 0 L ${-3.2 * invZoom} ${2.4 * invZoom}`}
                  transform={`translate(${ch.x.toFixed(2)}, ${ch.y.toFixed(2)}) rotate(${ch.deg.toFixed(1)})`}
                  fill="none"
                  stroke={palette.active}
                  strokeWidth={1.7 * invZoom}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={0.92}
                />
              ))}
            </g>
          )
        })}
        </g>
      )}

      {/* 2. Progressive animated active trace */}
      {showRouteLines && progressivePaths.length > 0 && (
        <g className="kaos-gps-progressive-layer" filter={reducedMotion ? undefined : 'url(#kaos-gps-glow)'}>
          {progressivePaths.map((gp) => {
            const palette = SEGMENT_COLORS[gp.type]
            const dashArray =
              gp.type === 'teleport'
                ? `${9 * invZoom} ${5 * invZoom}`
                : gp.type === 'soe'
                  ? `${5 * invZoom} ${3.5 * invZoom}`
                  : gp.type === 'unverified'
                    ? `${2.5 * invZoom} ${5 * invZoom}`
                    : undefined
            return (
              <path
                key={gp.key}
                d={gp.d}
                fill="none"
                stroke={palette.active}
                strokeWidth={strokeActive}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={dashArray}
                data-testid="gps-progressive-path"
              />
            )
          })}
        </g>
      )}

      {/* 3. Teleport / SOE Midpoint Callouts */}
      {showRouteLines && (
        <g className="kaos-gps-transition-badges">
        {segmentPaths
          .filter((s) => s.seg.type === 'teleport' || s.seg.type === 'soe' || s.seg.type === 'unverified')
          .map(({ range, seg, midPt }) => {
            if (!midPt) return null
            const mx = midPt.mapX * 1000
            const my = midPt.mapY * 1000
            const tag =
              seg.type === 'teleport'
                ? `GK ${seg.costAdena > 0 ? `${seg.costAdena.toLocaleString()}a` : 'FREE'}`
                : seg.type === 'soe'
                  ? 'SOE'
                  : '⚠'
            const bg =
              seg.type === 'teleport'
                ? '#0ea5e9'
                : seg.type === 'soe'
                  ? '#10b981'
                  : '#f97316'
            return (
              <g key={`badge-${range.segmentId}`} transform={`translate(${mx.toFixed(1)}, ${my.toFixed(1)})`}>
                <rect
                  x={-24 * invZoom}
                  y={-9 * invZoom}
                  width={48 * invZoom}
                  height={18 * invZoom}
                  rx={5 * invZoom}
                  fill="rgba(9, 14, 26, 0.94)"
                  stroke={bg}
                  strokeWidth={1.3 * invZoom}
                />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#f8fafc"
                  fontSize={8.5 * invZoom}
                  fontWeight={700}
                  fontFamily="system-ui, sans-serif"
                >
                  {tag}
                </text>
              </g>
            )
          })}
        </g>
      )}

      {/* 5. Luminous Animated GPS Beacon */}
      {showRouteLines && route.segments.length > 0 && (
        <g
          className="kaos-gps-beacon"
          transform={`translate(${beaconX.toFixed(2)}, ${beaconY.toFixed(2)})`}
          data-testid="gps-animated-beacon"
          data-world-x={Math.round(cursor.worldX)}
          data-world-y={Math.round(cursor.worldY)}
        >
          {!reducedMotion && (
            <circle
              className="kaos-gps-beacon-pulse"
              r={15 * invZoom}
              fill="none"
              stroke={activeColors.active}
              strokeWidth={1.8 * invZoom}
              opacity={0.7}
            />
          )}
          <circle
            r={8.5 * invZoom}
            fill={activeColors.glow}
            filter={reducedMotion ? undefined : 'url(#kaos-beacon-glow)'}
            opacity={0.78}
          />
          <circle
            r={5.2 * invZoom}
            fill="#ffffff"
            stroke={activeColors.active}
            strokeWidth={2.2 * invZoom}
          />
          <polygon
            points={`${9.5 * invZoom},0 ${3.5 * invZoom},${-3.4 * invZoom} ${3.5 * invZoom},${3.4 * invZoom}`}
            transform={`rotate(${headingDeg.toFixed(1)})`}
            fill={activeColors.active}
            stroke="#070b14"
            strokeWidth={0.8 * invZoom}
          />
        </g>
      )}
    </svg>

    {/* 4. Crisp Aspect-True HTML Waypoint Pins & Floating Nameplates (Zero Oval Distortion!) */}
    <div className="kaos-gps-pins-layer" aria-label="Marcadores de objetivos no mapa">
      {visibleWaypoints.map((gw) => {
        const badgeText = gw.allCompleted
          ? '✓'
          : gw.indices.length > 1
            ? `${gw.indices[0] + 1}`
            : gw.isOrigin
              ? '1'
              : String(gw.indices[0] + 1)

        const tone = gw.allCompleted
          ? 'done'
          : gw.hasActive
            ? 'active'
            : gw.isOrigin
              ? 'origin'
              : gw.isDestination
                ? 'finish'
                : 'step'

        return (
          <button
            key={gw.key}
            type="button"
            className={`kaos-map-pin-wrap is-${tone} ${gw.hasActive ? 'is-focused' : ''}`}
            style={{
              left: `${(gw.mapX * 100).toFixed(4)}%`,
              top: `${(gw.mapY * 100).toFixed(4)}%`,
            }}
            onClick={(e) => {
              e.stopPropagation()
              onSelectWaypoint?.(gw.indices[0])
            }}
            title={gw.labels.join(' · ')}
            aria-label={gw.primaryLabel}
            data-testid={`gps-waypoint-${gw.indices[0]}`}
            data-active={gw.hasActive ? 'true' : 'false'}
          >
            {gw.hasActive && (
              <span className="kaos-map-pin-nameplate">
                <span className="kaos-map-pin-dot" aria-hidden="true" />
                <span>{gw.primaryLabel}</span>
              </span>
            )}
            <span className="kaos-map-pin-medallion">
              {gw.hasActive && !reducedMotion && <span className="kaos-map-pin-halo" aria-hidden="true" />}
              <span className="kaos-map-pin-core">{badgeText}</span>
            </span>
          </button>
        )
      })}
    </div>
    </>
  )
}
