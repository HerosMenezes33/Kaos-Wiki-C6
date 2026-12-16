---
name: kaos-visual-engine
description: Universal non-destructive image processing, localized restoration, background removal, segmentation, branding (Dynamic & Embedded), optimization, batch pipelines, and SSIM/PSNR quality validation for the KAOS Ecosystem.
version: 3.0.0
---

# KAOS Visual Engine V3

## Propósito
Motor universal e independente de processamento visual (`ORIGINAL → CLEAN → BRANDED`), reutilizável em KAOS Wiki, Dota Society e futuros projetos.

## Garantias Obrigatórias
- **Não destrutivo:** originais preservados imutáveis em `workspace/originals/` com SHA-256 e rollback verificado.
- **Proteção de produção (`VI-30`):** escrita direta em `D:\Projetos\KAOS-Atlas\public\assets`, `L2Servera-Local` e `L2Tools-Local` bloqueada por código.
- **Regiões protegidas (`VI-23`):** edições localizadas (`restore-region`) garantem `0.0` de diferença de pixels fora da máscara em formato sem perdas.
- **Pixel-art protegido:** ícones `<= 64×64` nunca sofrem suavização bilinear ou compressão destrutiva.

## Comandos Oficiais (`D:\KAOS-Visual-Engine\kaos-visual.ps1`)
```powershell
.\kaos-visual.ps1 scan <dir> [--dry-run]
.\kaos-visual.ps1 analyze <image>
.\kaos-visual.ps1 preview <before> <after>
.\kaos-visual.ps1 edit <image> [--resize 640x360 --denoise --dry-run]
.\kaos-visual.ps1 remove-background <image> [--onnx --dry-run]
.\kaos-visual.ps1 replace-background <image> [--bg-image <path>]
.\kaos-visual.ps1 segment <image>
.\kaos-visual.ps1 restore-region <image> --box x,y,w,h [--dry-run]
.\kaos-visual.ps1 upscale <image> --scale 2
.\kaos-visual.ps1 optimize <image> --preset card
.\kaos-visual.ps1 watermark <image> --mode both
.\kaos-visual.ps1 rebrand <image> --mode both
.\kaos-visual.ps1 batch <dir> --operation optimize --preset quest [--dry-run]
.\kaos-visual.ps1 validate <before> <after> [--box x,y,w,h]
.\kaos-visual.ps1 rollback <asset_id> --stage ORIGINAL
.\kaos-visual.ps1 benchmark
.\kaos-visual.ps1 report
```
