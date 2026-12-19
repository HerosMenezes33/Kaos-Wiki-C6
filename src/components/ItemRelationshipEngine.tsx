import { useState } from 'react'
import { GradeBadge, ItemIcon, QuestTypeIcon, RichAttributeText } from './visual/KaosVisualKit'
import { buildRoute } from '../lib/router'
import type { WeaponSaRecord, WeaponSaVariant } from '../types/weaponSa'

export interface ItemRelationshipEngineProps {
  weapon: WeaponSaRecord
  highlightedSaId?: number
  onNavigate: (to: string) => void
}

/**
 * KAOS — Item Relationship Standard
 * Fluxo visual e interativo compartilhado:
 * Recipe (quando fabricável) -> Craft -> Arma Base -> Ramificações reais de SA (ou Dual +4) -> Arma Aprimorada
 */
export function ItemRelationshipEngine({ weapon, highlightedSaId, onNavigate }: ItemRelationshipEngineProps) {
  const [recipeIdx, setRecipeIdx] = useState(0)
  const [selectedSa, setSelectedSa] = useState<WeaponSaVariant | null>(
    weapon.specialAbilities.find((s) => s.saItemId === highlightedSaId) ?? weapon.specialAbilities[0] ?? null,
  )

  const activeRecipe = weapon.recipes[Math.min(recipeIdx, Math.max(0, weapon.recipes.length - 1))] ?? null

  return (
    <section className="kaos-ire-shell" aria-label={`Relacionamentos de ${weapon.name}`} data-standard="KAOS-Item-Relationship-Standard">
      <div className="kaos-ire-flow">
        {/* Etapa 1: Recipe (somente quando a arma possui recipe real C6) */}
        {activeRecipe ? (
          <div className="kaos-ire-node is-recipe">
            <span className="kaos-ire-step-tag">1. Recipe &amp; Craft</span>
            <div className="kaos-ire-node-head">
              <ItemIcon
                entityKind="recipe"
                canonicalId={activeRecipe.recipeItemId}
                iconKey={activeRecipe.iconFile}
                name={activeRecipe.recipeName}
                size={32}
              />
              <div>
                <strong>{activeRecipe.recipeName}</strong>
                <small>
                  {activeRecipe.successRate}% · Craft Lv.{activeRecipe.craftLevel} · {activeRecipe.ingredients.length} materiais
                </small>
              </div>
            </div>
            {weapon.recipes.length > 1 && (
              <div className="kaos-ire-sub-btns">
                {weapon.recipes.map((r, idx) => (
                  <button
                    key={r.recipeItemId}
                    type="button"
                    className={`kaos-mini-link ${idx === recipeIdx ? 'is-active' : ''}`}
                    onClick={() => setRecipeIdx(idx)}
                  >
                    {r.successRate}% (#{r.recipeItemId})
                  </button>
                ))}
              </div>
            )}
            <div className="kaos-ire-links">
              <button type="button" className="kaos-mini-link" onClick={() => onNavigate('/side')}>
                Recipes Crafter
              </button>
              <button type="button" className="kaos-mini-link" onClick={() => onNavigate('/workshop')}>
                Craft Workshop
              </button>
              <button type="button" className="kaos-mini-link" onClick={() => onNavigate('/farm')}>
                Smart Farm
              </button>
            </div>
          </div>
        ) : (
          <div className="kaos-ire-node is-source">
            <span className="kaos-ire-step-tag">1. Obtenção Direta C6</span>
            <p className="kaos-ire-note">
              {weapon.isDualEnchant4
                ? 'Forjada via Dual Craft Stamp no Blacksmith of Mammon / Blacksmith de cidade.'
                : weapon.dropSources.length > 0
                  ? `Sem recipe de craft na base C6 · Obtida via Drop/Spoil (${weapon.dropSources.length} fontes) ou Luxury Shop.`
                  : 'Sem recipe de craft na base C6 · Consulte Luxury Shop, NPC ou troca de Mammon.'}
            </p>
            <div className="kaos-ire-links">
              <button type="button" className="kaos-mini-link" onClick={() => onNavigate('/luxury')}>
                Luxury Shop
              </button>
              <button type="button" className="kaos-mini-link" onClick={() => onNavigate('/farm')}>
                Smart Farm
              </button>
            </div>
          </div>
        )}

        <span className="kaos-ire-arrow" aria-hidden="true">→</span>

        {/* Etapa 2: Arma Base */}
        <div className="kaos-ire-node is-base">
          <span className="kaos-ire-step-tag">2. Arma Base</span>
          <div className="kaos-ire-node-head">
            <ItemIcon
              entityKind="item"
              canonicalId={weapon.baseItemId}
              iconKey={weapon.iconFile}
              name={weapon.name}
              size={32}
            />
            <div>
              <a
                href={buildRoute('items', String(weapon.baseItemId))}
                onClick={(e) => {
                  e.preventDefault()
                  onNavigate(buildRoute('items', String(weapon.baseItemId)))
                }}
              >
                <strong>{weapon.name}</strong>
              </a>
              <div className="kaos-setcard-meta">
                <GradeBadge grade={weapon.grade} compact />
                <small>
                  P.Atk {weapon.pAtk} · M.Atk {weapon.mAtk}
                </small>
              </div>
            </div>
          </div>
          <div className="kaos-ire-links">
            <button type="button" className="kaos-mini-link" onClick={() => onNavigate(buildRoute('items', String(weapon.baseItemId)))}>
              Wiki Item #{weapon.baseItemId}
            </button>
            <button type="button" className="kaos-mini-link" onClick={() => onNavigate('/simulator')}>
              Simulador C6
            </button>
          </div>
        </div>

        <span className="kaos-ire-arrow" aria-hidden="true">→</span>

        {/* Etapa 3: Ramificações reais de SA ou Dual +4 */}
        <div className="kaos-ire-node is-sa">
          <span className="kaos-ire-step-tag">
            {weapon.isDualEnchant4 ? '3. Dual Sword +4 (C6)' : `3. Ramificações SA (${weapon.specialAbilities.length})`}
          </span>
          <div className="kaos-ire-sa-branches">
            {weapon.specialAbilities.map((sa) => {
              const active = selectedSa?.saItemId === sa.saItemId
              return (
                <button
                  key={sa.saItemId}
                  type="button"
                  className={`kaos-ire-sa-chip color-${sa.color.toLowerCase()} ${active ? 'is-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => setSelectedSa(sa)}
                >
                  {!weapon.isDualEnchant4 && sa.crystalItemId > 0 && (
                    <ItemIcon
                      entityKind="item"
                      canonicalId={sa.crystalItemId}
                      iconKey={sa.crystalIcon}
                      name={`${sa.color} Soul Crystal`}
                      size={18}
                      decorative
                    />
                  )}
                  <span>{sa.saName}</span>
                </button>
              )
            })}
          </div>
          {selectedSa && (
            <div className="kaos-ire-sa-detail">
              <p><RichAttributeText text={selectedSa.effect} iconSize={16} /></p>
              <div className="kaos-ire-links">
                {!weapon.isDualEnchant4 && (
                  <>
                    <button
                      type="button"
                      className="kaos-mini-link"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                      onClick={() => onNavigate('/quests/350')}
                    >
                      <QuestTypeIcon quest={{ id: 350, nameEn: 'Enhance Your Weapon' }} size={16} decorative />
                      <span>Quest #350 Enhance Your Weapon</span>
                    </button>
                    <button type="button" className="kaos-mini-link" onClick={() => onNavigate('/mechanics')}>
                      Guia Soul Crystal
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="kaos-mini-link"
                  onClick={() => onNavigate(buildRoute('items', String(selectedSa.saItemId)))}
                >
                  Arma SA #{selectedSa.saItemId}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Planejamento Consolidado Arma + SA */}
      {selectedSa && (
        <div className="kaos-ire-plan">
          <h4>Planejamento Integrado: {selectedSa.saItemName}</h4>
          <div className="kaos-ire-plan-grid">
            <div>
              <span>Soul Crystal / Requisito</span>
              <strong>
                {weapon.isDualEnchant4 ? (
                  'Enchant +4 (sem Soul Crystal em C6)'
                ) : selectedSa.crystalItemId > 0 ? (
                  <a
                    href={buildRoute('items', String(selectedSa.crystalItemId))}
                    onClick={(e) => {
                      e.preventDefault()
                      onNavigate(buildRoute('items', String(selectedSa.crystalItemId)))
                    }}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    <ItemIcon
                      entityKind="item"
                      canonicalId={selectedSa.crystalItemId}
                      iconKey={selectedSa.crystalIcon}
                      name={`${selectedSa.color} Soul Crystal`}
                      size={18}
                      decorative
                    />
                    <span>{`${selectedSa.color} Soul Crystal — Stage ${weapon.stage ?? 'C6'}`}</span>
                  </a>
                ) : (
                  `${selectedSa.color} Soul Crystal — Stage ${weapon.stage ?? 'C6'}`
                )}
              </strong>
            </div>
            <div>
              <span>Gemstone</span>
              <strong>
                {weapon.gemstone ? (
                  <a
                    href={buildRoute('items', String(weapon.gemstone.itemId))}
                    onClick={(e) => {
                      e.preventDefault()
                      if (weapon.gemstone) onNavigate(buildRoute('items', String(weapon.gemstone.itemId)))
                    }}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    <ItemIcon
                      entityKind="item"
                      canonicalId={weapon.gemstone.itemId}
                      iconKey={weapon.gemstone.iconFile}
                      name={weapon.gemstone.name}
                      size={18}
                      decorative
                    />
                    <span>{weapon.gemstone.name}</span>
                  </a>
                ) : (
                  'Conforme grade'
                )}
              </strong>
            </div>
            <div>
              <span>NPC Responsável</span>
              <strong>{weapon.gemstone ? weapon.gemstone.npc : 'Blacksmith'}</strong>
            </div>
            <div>
              <span>Craft da Arma Base</span>
              <strong>
                {activeRecipe
                  ? `${activeRecipe.successRate}% (${activeRecipe.ingredients.length} materiais)`
                  : 'Drop / Loja / Troca'}
              </strong>
            </div>
          </div>
          {activeRecipe && activeRecipe.ingredients.length > 0 && (
            <ul className="kaos-recipe-mat-list" style={{ marginTop: 8 }}>
              {activeRecipe.ingredients.slice(0, 6).map((ing) => (
                <li key={ing.itemId}>
                  <a
                    href={buildRoute('items', String(ing.itemId))}
                    onClick={(e) => {
                      e.preventDefault()
                      onNavigate(buildRoute('items', String(ing.itemId)))
                    }}
                  >
                    <ItemIcon entityKind="item" canonicalId={ing.itemId} iconKey={ing.iconFile} name={ing.name} size={20} decorative />
                    <span>{ing.name}</span>
                  </a>
                  <strong>×{ing.count.toLocaleString('pt-BR')}</strong>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}
