import { ItemIcon, QuestIcon } from '../../components/visual/KaosVisualKit'
import { CLASS_TRANSFER_REQUIREMENTS } from '../../data/classRequirementsC6'
import type { ShortLang } from '../../lib/heroAndPortalI18n'
import type { LocaleCode } from '../../lib/i18n'

const COPY: Record<ShortLang, { reqHeading: string; questGuideLink: string }> = {
  pt: { reqHeading: 'Requisitos de profissão', questGuideLink: 'Guia' },
  en: { reqHeading: 'Profession requirements', questGuideLink: 'Guide' },
  ru: { reqHeading: 'Требования профессии', questGuideLink: 'Гайд' },
  es: { reqHeading: 'Requisitos de profesión', questGuideLink: 'Guía' },
}

export interface ProfessionRequirementsBoxProps {
  classId: number
  lang: ShortLang
  locale: LocaleCode
  onOpenQuest: (slug: string) => void
}

export function hasProfessionRequirements(classId: number): boolean {
  const req = CLASS_TRANSFER_REQUIREMENTS[classId]
  return Boolean(req && req.stageType !== 'base' && (req.items.length > 0 || req.extraRequirementsPt?.length))
}

/**
 * Existing Profession Requirements component (placed in ClassDetailView center column
 * aligned with Race / Level Range cards — exact original markup, CSS classes and C6 data).
 */
export function ProfessionRequirementsBox({
  classId,
  lang,
  locale,
  onOpenQuest,
}: ProfessionRequirementsBoxProps) {
  const req = CLASS_TRANSFER_REQUIREMENTS[classId]
  if (!hasProfessionRequirements(classId) || !req) {
    return null
  }

  const copy = COPY[lang] ?? COPY.pt

  return (
    <div className="kaos-ct-preview-reqs" data-testid="kaos-class-preview-reqs">
      <div className="kaos-ct-preview-reqs-head">
        <span>{copy.reqHeading}</span>
        <small>Lv. {req.minLevel}+</small>
      </div>
      <p className="kaos-ct-preview-reqs-note">
        {lang === 'en' ? req.noteEn : req.notePt}
      </p>
      {req.items.length > 0 && (
        <ul className="kaos-ct-preview-marks">
          {req.items.map((it) => {
            const href = `/quests/${it.questSlug}`
            return (
              <li key={`${it.questId}:${it.itemId}`} className="kaos-ct-preview-mark-row">
                <ItemIcon
                  entityKind="item"
                  canonicalId={it.itemId}
                  iconKey={it.iconKey}
                  name={it.name}
                  size={36}
                  decorative
                />
                <div className="kaos-ct-preview-mark-info">
                  <strong>
                    {it.name} <span className="kaos-ct-mark-qty">×{it.quantity}</span>
                  </strong>
                  <small style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <QuestIcon kind="quest" size={14} locale={locale} decorative />
                    <span>
                      #{it.questId} · {it.questName} (Lv.{it.minLevel}+)
                    </span>
                  </small>
                </div>
                <a
                  href={href}
                  className="kaos-ct-mark-link"
                  onClick={(e) => {
                    e.preventDefault()
                    onOpenQuest(it.questSlug)
                  }}
                >
                  {copy.questGuideLink} →
                </a>
              </li>
            )
          })}
        </ul>
      )}
      {req.extraRequirementsPt && req.extraRequirementsPt.length > 0 && (
        <ul className="kaos-ct-preview-extra">
          {(lang === 'en' ? req.extraRequirementsEn || req.extraRequirementsPt : req.extraRequirementsPt).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
