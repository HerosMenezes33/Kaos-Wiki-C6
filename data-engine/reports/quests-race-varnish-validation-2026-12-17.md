# Quest filters and Varnish icon validation — 2026-12-17

## Scope

- Individual race filters display quests with `raceEligibilityStatus=specific` that include that race. Universal quests remain included only in `Todas`.
- `Todas` retains the full 341 quest catalog.
- Material quest category icon resolves by the canonical database item: Varnish, item ID 1865, `etc_pouch_yellow_i00.png`.
- No unrelated filters, icons, or layout were changed for this verification.

## Live browser evidence

Validated against `http://localhost:4173` after the final production build.

- `GET /` returned 200 and matched `dist/index.html` byte-for-byte.
- Served entry `/assets/index-BWFrAMWn.js` returned 200 and matched `dist/assets/index-BWFrAMWn.js` byte-for-byte; SHA-256 `a3c850182ea4df8822e45cbc669eaa6220cbcad6ba918dad6196944c719177ad`.
- Database record for item 1865 maps to `etc_pouch_yellow_i00.png`; served asset returned 200, `image/png`, 2,180 bytes; SHA-256 `1732206054b33026523a7ee2cdcd27d028172f45918512b02d9a96d089da61a4`. The public and dist copies have the same SHA-256.
- Live race-filter counts: Todas 341, Human 40, Elf 39, Dark Elf 38, Orc 26, Dwarf 18. The individual race filters include only quests with specific race restrictions; multi-race quests count in each eligible race.
- UI screenshots were captured from the live browser. The material quest list loaded the Varnish sack icon at its native 32×32 size; quest #617 declared `material` and loaded the same icon with HTTP 200.
- The focused Playwright spec passed in Chromium, Firefox, WebKit and mobile: 8/8 executions across the four projects. It also checked 4 locales and offline fallback.

## Screenshots

- `quest-race-filter-all-4173.png` — all filter with 341 quests and recalculated individual counters.
- `quest-race-filter-human-4173.png` — Human filter active, 40 quests, race-restricted rows.
- `quest-material-icon-4173.png` — material category with the original sack displayed in quest rows.
- `quest-varnish-detail-617-4173.png` — quest #617 detail and loaded Varnish-category icon.

## Project quality gates

- `npm run engine:build`: passed; offline run, zero engine errors.
- `npm test`: passed, 31 files and 140 tests.
- `npm run build`: passed for public and admin applications.
- `npm run validate:data`: blocked by pre-existing asset pipeline requirements (`blocked_missing_client_and_commercial_license`, `blocked_missing_client_skillgrp_and_commercial_license`).
- `npm run audit:independence`: blocked by existing findings: corrupt `skill4717.png`, two external-iframe references, and four `community_votes` foreign-key violations. Unauthorized external resources loaded at runtime: 0.
- Full `npm run test:e2e`: 84 passed, 133 failed, 3 skipped out of 220. Both focused quest specs passed in all four browser projects. Failures were in unrelated legacy layout, asset-pipeline and module expectations (for example, an Armor Sets test expects the old `ARMOR SETS C6` heading).

The full repository quality gate is therefore not green because of unrelated existing failures. The two requested quest fixes passed their dedicated visual and functional validation on the currently served build.
