import { describe, expect, it } from 'vitest'
import {
  clearAssetResolutionCache,
  DEFAULT_ASSET_ENGINE_CONFIG,
  getAssetCoverageReport,
  resolveEntityAsset,
  validateAssetUrl,
} from './assetEngine'

describe('KAOS Asset Engine — Resolução Canônica, Crônica C6, Anti-SSRF e Cobertura Real', () => {
  it('resolve ícones locais autorizados por ID canônico e reporta estado neutro quando pendente de licença', () => {
    clearAssetResolutionCache()
    // Imperial Crusader Helmet (#6378) tem ícone real na biblioteca local autorizada
    const helm = resolveEntityAsset({
      entityKind: 'armor-piece',
      canonicalId: 6378,
      config: DEFAULT_ASSET_ENGINE_CONFIG,
    })
    expect(helm.available).toBe(true)
    expect(helm.status).toBe('authorized-local')
    expect(helm.url).toBe('/assets/items/armor_helmet_i00.png')
    expect(helm.validated).toBe(true)

    // Monstro local (20035) resolve retrato WebP
    const mob = resolveEntityAsset({
      entityKind: 'monster',
      canonicalId: 20035,
      config: DEFAULT_ASSET_ENGINE_CONFIG,
    })
    expect(mob.available).toBe(true)
    expect(mob.assetKind).toBe('portrait')
    expect(mob.url).toBe('/assets/monsters/20035.webp')

    // Skill sem iconKey canônico retorna estado neutro honesto (nunca fake icon!)
    const sk = resolveEntityAsset({
      entityKind: 'skill',
      canonicalId: 256,
      config: DEFAULT_ASSET_ENGINE_CONFIG,
    })
    expect(sk.available).toBe(false)
    expect(sk.status).toBe('commercial-review-required')
    expect(sk.url).toBeNull()

    // Case-insensitive local iconKey resolve sem falha silenciosa
    const swordUpper = resolveEntityAsset({
      entityKind: 'item',
      canonicalId: 2,
      iconKey: 'Weapon_Long_Sword_i00.PNG',
      config: DEFAULT_ASSET_ENGINE_CONFIG,
    })
    expect(swordUpper.available).toBe(true)
    expect(swordUpper.status).toBe('authorized-local')
    expect(swordUpper.url).toBe('/assets/items/weapon_long_sword_i00.png')

    // Item/Armor piece/Skill com iconKey canônico fora da biblioteca local resolve via KAOS Gateway API First (sem hotlink)
    const breastplate = resolveEntityAsset({
      entityKind: 'armor-piece',
      canonicalId: 6373,
      config: DEFAULT_ASSET_ENGINE_CONFIG,
    })
    expect(breastplate.available).toBe(true)
    expect(breastplate.status).toBe('api-first-gateway')
    expect(breastplate.url).toBe('/api/assets/icon/armor_t88_u_i00.png')

    const skillWithCanonicalIcon = resolveEntityAsset({
      entityKind: 'skill',
      canonicalId: 239,
      iconKey: 'skill0239.png',
      config: DEFAULT_ASSET_ENGINE_CONFIG,
    })
    expect(skillWithCanonicalIcon.available).toBe(true)
    expect(skillWithCanonicalIcon.status).toBe('api-first-gateway')
    expect(skillWithCanonicalIcon.url).toBe('/api/assets/icon/skill0239.png')
  })

  it('bloqueia assets de outra crônica como Interlude C6 e protege contra SSRF/protocolos inseguros', () => {
    const h5 = resolveEntityAsset({
      entityKind: 'item',
      canonicalId: 6378,
      chronicle: 'high-five',
      config: DEFAULT_ASSET_ENGINE_CONFIG,
    })
    expect(h5.available).toBe(false)
    expect(h5.status).toBe('chronicle-mismatch')

    expect(validateAssetUrl('/assets/items/armor_helmet_i00.png').allowed).toBe(true)
    expect(validateAssetUrl('/assets/../../../etc/passwd').allowed).toBe(false)
    expect(validateAssetUrl('http://127.0.0.1/icon.png').allowed).toBe(false)
    expect(validateAssetUrl('https://localhost/icon.png').allowed).toBe(false)
    expect(validateAssetUrl('https://192.168.1.10/icon.png').allowed).toBe(false)
    expect(validateAssetUrl('javascript:alert(1)').allowed).toBe(false)
    expect(validateAssetUrl('https://cdn.example.com/l2/icon.png').allowed).toBe(true)
  })

  it('expõe denominadores reais e honestos no relatório de cobertura sem inflar percentuais', () => {
    const report = getAssetCoverageReport()
    expect(report.totalLocalFiles).toBeGreaterThanOrEqual(230)
    const armorCat = report.categories.find((c) => c.entityKind === 'armor-piece')
    expect(armorCat).toBeDefined()
    expect(armorCat!.universeAudited).toBe(183)
    expect(armorCat!.authorizedLocal).toBe(62)
    expect(armorCat!.commercialReviewPending).toBe(121)
    expect(armorCat!.authorizedLocal + armorCat!.commercialReviewPending).toBe(armorCat!.universeAudited)
  })
})
