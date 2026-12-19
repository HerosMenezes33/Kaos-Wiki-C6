/**
 * Shared KAOS GPS Playback Hook
 * Drives requestAnimationFrame progressive route tracing along true arc-length geometry,
 * survives zoom/pan/mode switches, respects prefers-reduced-motion, and emits camera follow targets.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ADEN_C6_CALIBRATION, type AffineCalibration } from '../mapEngine'
import type { NavRouteResult } from './navigationTypes'
import {
  buildFlattenedRouteTrack,
  getNextWaypointDistance,
  sampleRouteAtDistance,
  type FlattenedRouteTrack,
  type SampledGpsCursor,
} from './routeAnimator'

export interface UseGpsPlaybackOptions {
  route: NavRouteResult | null
  calibration?: AffineCalibration
  baseSpeedUnitsPerSec?: number
  autoStart?: boolean
  initialSpeedMultiplier?: number
  onCameraFollow?: (mapX: number, mapY: number, worldX: number, worldY: number, worldZ: number) => void
}

export interface GpsPlaybackState {
  track: FlattenedRouteTrack | null
  cursor: SampledGpsCursor | null
  isPlaying: boolean
  speedMultiplier: number
  autoFollow: boolean
  reducedMotion: boolean
  togglePlay: () => void
  play: () => void
  pause: () => void
  reset: () => void
  nextObjective: () => void
  setSpeedMultiplier: (speed: number) => void
  setAutoFollow: (follow: boolean) => void
  toggleAutoFollow: () => void
  seekProgress: (progress01: number) => void
  seekDistance: (dist: number) => void
}

export function useGpsPlayback({
  route,
  calibration = ADEN_C6_CALIBRATION,
  baseSpeedUnitsPerSec = 2600,
  autoStart = true,
  initialSpeedMultiplier = 2,
  onCameraFollow,
}: UseGpsPlaybackOptions): GpsPlaybackState {
  const [reducedMotion, setReducedMotion] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [speedMultiplier, setSpeedMultiplier] = useState(initialSpeedMultiplier)
  const [autoFollow, setAutoFollow] = useState(false)
  const [distance, setDistance] = useState(0)

  const onFollowRef = useRef(onCameraFollow)
  onFollowRef.current = onCameraFollow

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReducedMotion(mq.matches)
    const listener = (ev: MediaQueryListEvent) => setReducedMotion(ev.matches)
    mq.addEventListener?.('change', listener)
    return () => mq.removeEventListener?.('change', listener)
  }, [])

  const track = useMemo(() => {
    if (!route || route.segments.length === 0) return null
    return buildFlattenedRouteTrack(route, calibration)
  }, [route, calibration])

  // Reset distance & optionally start when a genuinely NEW route ID arrives
  const prevRouteIdRef = useRef<string | null>(null)
  useEffect(() => {
    const nextId = route?.id ?? null
    if (nextId === prevRouteIdRef.current) return
    prevRouteIdRef.current = nextId
    if (!track) {
      setDistance(0)
      setIsPlaying(false)
      return
    }
    if (reducedMotion) {
      setDistance(track.totalLength)
      setIsPlaying(false)
    } else {
      setDistance(0)
      setIsPlaying(Boolean(autoStart))
    }
  }, [route?.id, track, autoStart, reducedMotion])

  // requestAnimationFrame loop scaled to true route distance so short village quests & cross-map routes feel smooth
  useEffect(() => {
    if (!isPlaying || !track) return
    let rafId = 0
    let lastTs = performance.now()
    // Adaptive base velocity so even 500k-unit cross-continent routes animate smoothly (~16s at 1x)
    // while short 4k-unit village routes animate crisply (~5s at 1x)
    const adaptiveSpeed = Math.max(
      baseSpeedUnitsPerSec,
      Math.min(48000, track.totalLength / 11),
    )

    const tick = (now: number) => {
      const dt = Math.min(0.08, Math.max(0.001, (now - lastTs) / 1000))
      lastTs = now
      setDistance((prev) => {
        const next = prev + adaptiveSpeed * speedMultiplier * dt
        if (next >= track.totalLength) {
          setIsPlaying(false)
          return track.totalLength
        }
        return next
      })
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [isPlaying, track, speedMultiplier, baseSpeedUnitsPerSec])

  const cursor = useMemo(() => {
    if (!route || !track) return null
    return sampleRouteAtDistance(route, track, distance)
  }, [route, track, distance])

  // Auto-follow camera emission (throttled cleanly to animation frames)
  useEffect(() => {
    if (!autoFollow || !cursor || !onFollowRef.current) return
    onFollowRef.current(cursor.mapX, cursor.mapY, cursor.worldX, cursor.worldY, cursor.worldZ)
  }, [autoFollow, cursor])

  const play = useCallback(() => {
    if (!track) return
    setDistance((d) => (d >= track.totalLength - 1 ? 0 : d))
    setIsPlaying(true)
  }, [track])

  const pause = useCallback(() => setIsPlaying(false), [])

  const togglePlay = useCallback(() => {
    if (!track) return
    if (isPlaying) {
      setIsPlaying(false)
    } else {
      setDistance((d) => (d >= track.totalLength - 1 ? 0 : d))
      setIsPlaying(true)
    }
  }, [isPlaying, track])

  const reset = useCallback(() => {
    setDistance(0)
    setIsPlaying(false)
  }, [])

  const nextObjective = useCallback(() => {
    if (!track) return
    const nextD = getNextWaypointDistance(track, distance)
    setDistance(nextD)
  }, [track, distance])

  const seekProgress = useCallback(
    (progress01: number) => {
      if (!track) return
      const clamped = Math.max(0, Math.min(1, progress01))
      setDistance(clamped * track.totalLength)
    },
    [track],
  )

  const seekDistance = useCallback(
    (d: number) => {
      if (!track) return
      setDistance(Math.max(0, Math.min(track.totalLength, d)))
    },
    [track],
  )

  const toggleAutoFollow = useCallback(() => setAutoFollow((v) => !v), [])

  return {
    track,
    cursor,
    isPlaying,
    speedMultiplier,
    autoFollow,
    reducedMotion,
    togglePlay,
    play,
    pause,
    reset,
    nextObjective,
    setSpeedMultiplier,
    setAutoFollow,
    toggleAutoFollow,
    seekProgress,
    seekDistance,
  }
}
