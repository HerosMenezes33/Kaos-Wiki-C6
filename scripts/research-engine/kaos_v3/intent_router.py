"""Natural-Language Intent Router & Intelligent Tool Selector for KAOS Research Engine V3.

Maps natural language commands (PT/EN) and content signals to optimal adapters
and safe fallback chains without ever permitting access-control bypasses.
"""
from __future__ import annotations

import re
from urllib.parse import urlsplit

from .models import RouteDecision
from .tool_registry import ToolRegistry

INTENT_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("serve_local", re.compile(r"\b(abra\s+a\s+vers[ãa]o\s+local|mostre\s+o\s+ip|ip\s+e\s+a\s+porta|reinicie\s+o\s+servidor\s+local|serve[-_\s]local)\b", re.I)),
    ("functional_reconstruct", re.compile(r"\b(reconstru[ai]|reconstru[çc][ãa]o|extra[ií]a\s+e\s+reconstru|levante.*localmente|vers[ãa]o\s+local|corrija.*vers[ãa]o\s+local)\b", re.I)),
    ("certify_offline", re.compile(r"\b(certifique|certifica[çc][ãa]o|teste\s+offline|modo\s+offline|valide\s+todas\s+as\s+ferramentas|screenshots?\s+de\s+valida[çc][ãa]o|assets?\s+quebrados)\b", re.I)),
    ("full_scraper", re.compile(r"\b(site inteiro|full\s*scraper|extra[ií]a.*inteiro|tudo|biblioteca local|mirror completo)\b", re.I)),
    ("video_media", re.compile(r"\b(v[ií]deo|video|youtube|vimeo|áudio|audio|transcrev|stream)\b", re.I)),
    ("images_assets", re.compile(r"\b(imagens?\s*originais|ícones|icones|assets?|sprites?|texturas?|galeria)\b", re.I)),
    ("documents_ocr", re.compile(r"\b(documentos?|pdf|docx|ocr|manuais?|artigos?\s+pdf)\b", re.I)),
    ("maps_3d", re.compile(r"\b(mapas?|modelos?\s*3d|gltf|glb|obj|malha|tiles?|coordenadas?)\b", re.I)),
    ("formula_calc", re.compile(r"\b(calculadora|f[oó]rmula|formula|simulador|como.*funciona|matem[aá]tic)\b", re.I)),
    ("functional_design", re.compile(r"\b(analise.*ferramentas|analise.*design|ui/?ux|interativ|layout|componentes?)\b", re.I)),
    ("api_data", re.compile(r"\b(api\s*p[uú]blica|endpoint|json|rest|graphql|dataset|dados\s+desta\s+api)\b", re.I)),
    ("compare_sources", re.compile(r"\b(compare|comparar|diff|diferen[çc]as?\s+entre)\b", re.I)),
    ("watchdog_supervise", re.compile(r"\b(watchdog|recupera[çc][ãa]o autom[áa]tica|supervis[ãa]o|todas as extra[çc][õo]es|minhas extra[çc][õo]es|opera[çc][õo]es interrompidas|progresso)\b", re.I)),
    ("mission_pause", re.compile(r"\b(pause|pausar)\s+(esta\s+)?(miss[ãa]o|extra[çc][ãa]o)\b", re.I)),
    ("recover_missing", re.compile(r"\b(recupere|faltantes|missing|retome|retomar|atualize.*extra[çc][ãa]o|incremental)\b", re.I)),
    ("validate_audit", re.compile(r"\b(valide|validar|audite|auditoria|integridade|sa[úu]de do extrator)\b", re.I)),
    ("obsidian_doc", re.compile(r"\b(obsidian|canvas|documenta[çc][ãa]o|backup|restaura)\b", re.I)),
)


class IntentRouter:
    """Interprets natural commands and selects the best tool pipeline based on ToolRegistry."""

    def __init__(self, registry: ToolRegistry | None = None) -> None:
        self.registry = registry or ToolRegistry()

    def classify_intent(self, prompt_or_mode: str, target: str = "") -> str:
        text = (prompt_or_mode or "").strip()
        for intent_id, rx in INTENT_PATTERNS:
            if rx.search(text):
                return intent_id

        # Inspect target URL/file clues if prompt is generic
        t = (target or "").strip().lower()
        sp = urlsplit(t)
        path = sp.path
        if path.endswith((".pdf", ".docx")):
            return "documents_ocr"
        if path.endswith((".gltf", ".glb", ".obj", ".stl")):
            return "maps_3d"
        if path.endswith((".png", ".jpg", ".jpeg", ".webp", ".svg", ".avif")):
            return "images_assets"
        if path.endswith(".json") or "/api/" in path or "/v1/" in path or "/graphql" in path:
            return "api_data"
        if any(dom in (sp.hostname or "") for dom in ("youtube.com", "youtu.be", "vimeo.com")):
            return "video_media"
        return "static_extract"

    def route(
        self,
        prompt_or_mode: str,
        target: str = "",
        *,
        is_dynamic: bool = False,
        large_dataset: bool = False,
    ) -> RouteDecision:
        intent = self.classify_intent(prompt_or_mode, target)
        avail = {t["id"]: t["installed"] for t in self.registry.inspect_all()["tools"]}

        if intent == "functional_reconstruct":
            tools = [t for t in ("httpx", "selectolax", "playwright", "pillow", "sqlite3") if avail.get(t) or t == "sqlite3"]
            return RouteDecision(
                intent=intent,
                content_type="functional_reconstruction",
                primary_adapter="functional_reconstructor",
                fallback_adapters=["full_scraper", "dynamic_browser"],
                tools_selected=tools or ["httpx", "playwright"],
                reason="KAOS Functional Reconstruction Engine (modo FULL): extrai, recupera dependências, levanta servidor local 127.0.0.1, valida visual/funcional/offline e certifica.",
            )

        if intent == "serve_local":
            return RouteDecision(
                intent=intent,
                content_type="local_server",
                primary_adapter="local_mirror_server",
                fallback_adapters=["functional_reconstructor"],
                tools_selected=["python", "http.server", "psutil"],
                reason="Servidor local dedicado KAOS (127.0.0.1) com healthcheck /_kaos-health, /_kaos-catalog, roteamento SSR/SPA e cache local de APIs.",
            )

        if intent == "certify_offline":
            tools = [t for t in ("playwright", "pillow", "httpx") if avail.get(t)]
            return RouteDecision(
                intent=intent,
                content_type="offline_certification",
                primary_adapter="functional_certifier",
                fallback_adapters=["dynamic_browser"],
                tools_selected=tools or ["playwright"],
                reason="Certificação visual, funcional e offline estrita (bloqueio de tráfego externo) com screenshots Desktop/Tablet/Mobile e matriz de 12 estados.",
            )

        if intent == "full_scraper":
            tools = [t for t in ("httpx", "selectolax", "trafilatura", "extruct", "playwright", "warcio", "pillow", "duckdb", "networkx", "blake3") if avail.get(t)]
            return RouteDecision(
                intent=intent,
                content_type="full_website",
                primary_adapter="full_scraper",
                fallback_adapters=["functional_reconstructor", "static_html", "dynamic_browser"],
                tools_selected=tools or ["httpx"],
                reason="KAOS Full Scraper (modo padrão FULL) combina descoberta, crawling, assets, WARC, validação, reconstrução funcional local e certificação offline.",
            )

        if intent == "video_media":
            tools = [t for t in ("yt-dlp", "ffmpeg") if avail.get(t)]
            return RouteDecision(
                intent=intent,
                content_type="media_video",
                primary_adapter="media_ytdlp" if avail.get("yt-dlp") else "static_asset",
                fallback_adapters=["static_asset"],
                tools_selected=tools or ["httpx"],
                reason="Extração de mídia pública autorizada via yt-dlp (sem contorno de DRM/paywall).",
            )

        if intent == "documents_ocr":
            tools = [t for t in ("pdfplumber", "pypdf", "python-docx", "docling", "tesseract") if avail.get(t)]
            return RouteDecision(
                intent=intent,
                content_type="document",
                primary_adapter="document_extractor",
                fallback_adapters=["static_asset"],
                tools_selected=tools or ["pypdf"],
                reason="Extração estruturada de texto e tabelas de PDF/DOCX com bibliotecas permissivas locais.",
            )

        if intent == "maps_3d":
            tools = [t for t in ("trimesh", "shapely", "pillow", "httpx") if avail.get(t)]
            return RouteDecision(
                intent=intent,
                content_type="map_or_3d",
                primary_adapter="map_3d_inspector",
                fallback_adapters=["static_asset"],
                tools_selected=tools or ["httpx"],
                reason="Inspeção de malhas 3D (GLTF/GLB/OBJ via trimesh) e geometria/tiles de mapas (Shapely/Pillow).",
            )

        if intent in ("formula_calc", "functional_design") or is_dynamic:
            tools = [t for t in ("playwright", "selectolax", "pillow") if avail.get(t)]
            return RouteDecision(
                intent=intent,
                content_type="dynamic_spa",
                primary_adapter="dynamic_browser",
                fallback_adapters=["static_html"],
                tools_selected=tools or ["httpx"],
                reason="Aplicação dinâmica/interativa exige Playwright para inspecionar DOM real, estados, rede pública e fórmulas.",
            )

        if intent == "api_data":
            tools = [t for t in ("httpx", "pydantic", "jsonschema", "duckdb", "polars") if avail.get(t)]
            return RouteDecision(
                intent=intent,
                content_type="public_api",
                primary_adapter="api_extractor",
                fallback_adapters=["static_html"],
                tools_selected=tools or ["httpx"],
                reason="API pública estruturada usa HTTPX + validação Pydantic/JSONSchema (+ DuckDB/Polars para datasets volumosos).",
            )

        if intent == "compare_sources":
            tools = [t for t in ("deepdiff", "duckdb", "polars") if avail.get(t)]
            return RouteDecision(
                intent=intent,
                content_type="comparison",
                primary_adapter="diff_comparator",
                fallback_adapters=[],
                tools_selected=tools or ["deepdiff"],
                reason="Comparação estrutural profunda entre duas fontes ou versões com DeepDiff.",
            )

        if intent in ("watchdog_supervise", "mission_pause"):
            return RouteDecision(
                intent=intent,
                content_type="watchdog_control",
                primary_adapter="watchdog_supervisor",
                fallback_adapters=[],
                tools_selected=["psutil", "sqlite3"],
                reason="KAOS Watchdog + Mission Registry controla supervisão, heartbeats, pausas manuais e recuperação automática.",
            )

        if intent == "images_assets":
            tools = [t for t in ("httpx", "selectolax", "pillow", "blake3") if avail.get(t)]
            return RouteDecision(
                intent=intent,
                content_type="assets",
                primary_adapter="asset_extractor",
                fallback_adapters=["dynamic_browser"],
                tools_selected=tools or ["httpx"],
                reason="Coleta deduplicada (SHA-256 + BLAKE3) e validação física real com Pillow.",
            )

        # Default: static web extraction (fast path)
        tools = [t for t in ("httpx", "selectolax", "trafilatura", "extruct") if avail.get(t)]
        if large_dataset:
            for extra in ("duckdb", "polars"):
                if avail.get(extra):
                    tools.append(extra)
        return RouteDecision(
            intent=intent,
            content_type="static_html",
            primary_adapter="static_html",
            fallback_adapters=["dynamic_browser"],
            tools_selected=tools or ["httpx"],
            reason="Caminho rápido assíncrono: HTTPX + Selectolax + Trafilatura + Extruct (fallback Playwright apenas se página for SPA dinâmica).",
        )
