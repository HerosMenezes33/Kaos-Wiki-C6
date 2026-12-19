/**
 * KAOS GPS Playback & Telemetry Bar
 * Controls progressive route animation: Play/Pause/Resume, Reset, Next Objective,
 * Speed multiplier, Auto-Follow camera, Fit-to-Route, and Video Engine JSON Export.
 */
import type { LocaleCode } from '../../lib/i18n'
import { formatEtaDuration } from '../../lib/navigation/navigationEngine'
import { getNavUiCopy } from '../../lib/navigation/navigationI18n'
import type { NavRouteResult } from '../../lib/navigation/navigationTypes'
import type { SampledGpsCursor } from '../../lib/navigation/routeAnimator'

export interface GpsPlaybackBarProps {
  locale: LocaleCode
  route: NavRouteResult
  cursor: SampledGpsCursor
  isPlaying: boolean
  speedMultiplier: number
  autoFollow: boolean
  compact?: boolean
  onTogglePlay: () => void
  onReset: () => void
  onNextObjective: () => void
  onChangeSpeed: (speed: number) => void
  onToggleAutoFollow: () => void
  onSeekProgress: (progress01: number) => void
  onFitRoute?: () => void
  onRecalculate?: () => void
  onExportVideoJson?: () => void
}

const SPEED_OPTIONS = [1, 2, 5, 10, 25]

export function GpsPlaybackBar({
  locale,
  route,
  cursor,
  isPlaying,
  speedMultiplier,
  autoFollow,
  compact = false,
  onTogglePlay,
  onReset,
  onNextObjective,
  onChangeSpeed,
  onToggleAutoFollow,
  onSeekProgress,
  onFitRoute,
  onRecalculate,
  onExportVideoJson,
}: GpsPlaybackBarProps) {
  const t = getNavUiCopy(locale)
  const pct = Math.round(cursor.progress01 * 100)
  const isFinished = cursor.progress01 >= 0.999

  return (
    <div
      className={`kaos-gps-playback-bar ${compact ? 'is-compact' : ''}`}
      role="region"
      aria-label="Controles de reprodução da rota GPS"
      data-testid="gps-playback-bar"
    >
      <div className="kaos-gps-playback-controls">
        <button
          type="button"
          className={`pill ${isPlaying ? 'is-active' : ''}`}
          onClick={onTogglePlay}
          data-testid="gps-play-toggle"
        >
          {isPlaying ? `⏸ ${t.pause}` : cursor.progress01 > 0.01 && !isFinished ? `▶ ${t.resume}` : `▶ ${t.play}`}
        </button>

        <button
          type="button"
          className="pill"
          onClick={onReset}
          data-testid="gps-reset-btn"
          title={t.reset}
        >
          ↺ {t.reset}
        </button>

        <button
          type="button"
          className="pill"
          onClick={onNextObjective}
          data-testid="gps-next-objective-btn"
          title={t.nextObjective}
        >
          ⏭ {t.nextObjective}
        </button>

        <label className="kaos-gps-speed-select" aria-label={t.speed}>
          <span>{t.speed}</span>
          <select
            value={speedMultiplier}
            onChange={(e) => onChangeSpeed(Number(e.target.value))}
            data-testid="gps-speed-select"
          >
            {SPEED_OPTIONS.map((sp) => (
              <option key={sp} value={sp}>
                {sp}×
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className={`pill ${autoFollow ? 'is-active' : ''}`}
          aria-pressed={autoFollow}
          onClick={onToggleAutoFollow}
          data-testid="gps-autofollow-toggle"
        >
          ◎ {t.autoFollow}
        </button>

        {onFitRoute && (
          <button type="button" className="pill" onClick={onFitRoute} data-testid="gps-fit-route-btn">
            ⤢ {t.fitRoute}
          </button>
        )}

        {onRecalculate && (
          <button type="button" className="pill" onClick={onRecalculate} data-testid="gps-recalc-btn">
            ↻ {t.recalculate}
          </button>
        )}

        {onExportVideoJson && (
          <button
            type="button"
            className="pill"
            onClick={onExportVideoJson}
            data-testid="gps-export-video-btn"
            title="Exportar contrato JSON determinístico para KAOS Video Engine"
          >
            🎬 {t.exportVideoJson}
          </button>
        )}
      </div>

      {/* Progress Scrubber + Live Telemetry */}
      <div className="kaos-gps-scrubber-row">
        <input
          type="range"
          min={0}
          max={1000}
          value={Math.round(cursor.progress01 * 1000)}
          onChange={(e) => onSeekProgress(Number(e.target.value) / 1000)}
          aria-label="Progresso da animação da rota"
          className="kaos-gps-scrubber"
          data-testid="gps-progress-scrubber"
        />
        <span className="kaos-gps-pct" data-testid="gps-progress-pct">
          {pct}%
        </span>
      </div>

      <div className="kaos-gps-telemetry-strip">
        <span className="kaos-gps-stat">
          <strong>{t.distance}:</strong> {(route.totalDistanceUnits / 1000).toFixed(1)}k u
        </span>
        <span className="kaos-gps-stat">
          <strong>{t.eta}:</strong> {formatEtaDuration(route.totalDurationSeconds)}
        </span>
        <span className="kaos-gps-stat">
          <strong>{t.adenaCost}:</strong> {route.totalCostAdena.toLocaleString()} Adena
        </span>
        {route.gatekeeperHops > 0 && (
          <span className="kaos-gps-stat is-gk">
            GK ×{route.gatekeeperHops}
          </span>
        )}
        {route.soeUses > 0 && (
          <span className="kaos-gps-stat is-soe">
            SOE ×{route.soeUses}
          </span>
        )}
        <span
          className={`kaos-gps-precision-badge is-${route.precisionSummary}`}
          data-testid="gps-precision-badge"
        >
          {route.precisionSummary === 'verified'
            ? `✓ ${t.verifiedGeodata}`
            : route.precisionSummary === 'partial-unverified'
              ? `⚠ ${t.partialUnverified}`
              : `✕ ${t.unreachable}`}
        </span>
        {cursor.activeSegment && (
          <span className="kaos-gps-active-seg" data-testid="gps-active-segment">
            {t.segmentTypes[cursor.activeSegment.type]}: <strong>{cursor.activeSegment.label}</strong>
          </span>
        )}
      </div>

      {route.warnings.length > 0 && (
        <div className="kaos-gps-warnings" role="alert" data-testid="gps-route-warnings">
          {route.warnings.map((w, idx) => (
            <p key={idx}>⚠ {w}</p>
          ))}
        </div>
      )}
    </div>
  )
}
