"""Discovery Engine — sitemaps, links, pagination, srcset, CSS url(), JSON-LD/OpenGraph, public APIs, media & 3D assets."""
from __future__ import annotations

import re
import xml.etree.ElementTree as ET
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any
from urllib.parse import urldefrag, urljoin, urlsplit

import httpx

try:
    from selectolax.lexbor import LexborHTMLParser as SelectolaxParser
except ImportError:  # pragma: no cover
    try:
        from selectolax.parser import HTMLParser as SelectolaxParser
    except ImportError:
        SelectolaxParser = None  # type: ignore[assignment]

try:
    import extruct
except ImportError:  # pragma: no cover
    extruct = None  # type: ignore[assignment]

IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".avif", ".ico"}
DOC_EXTS = {".pdf", ".docx", ".doc", ".csv", ".tsv", ".xlsx", ".txt", ".md"}
MEDIA_EXTS = {".mp4", ".webm", ".m3u8", ".mp3", ".ogg", ".wav"}
MODEL_3D_EXTS = {".gltf", ".glb", ".obj", ".stl", ".fbx", ".dae"}
STYLE_SCRIPT_EXTS = {".css", ".js", ".mjs", ".woff", ".woff2", ".ttf", ".eot", ".webmanifest"}

CSS_URL_RE = re.compile(r'url\(\s*["\']?([^)"\']+)["\']?\s*\)', re.I)
API_HINT_RE = re.compile(r'["\']((?:https?://[^"\']+)?/(?:api|v\d+|graphql|data)/[^"\'\s<>]+)["\']', re.I)


@dataclass
class DiscoveryInventory:
    seed_url: str
    origin: str
    pages: list[str] = field(default_factory=list)
    pagination_links: list[str] = field(default_factory=list)
    sitemaps: list[str] = field(default_factory=list)
    images: list[str] = field(default_factory=list)
    documents: list[str] = field(default_factory=list)
    media: list[str] = field(default_factory=list)
    models_3d: list[str] = field(default_factory=list)
    styles_scripts: list[str] = field(default_factory=list)
    api_endpoints: list[str] = field(default_factory=list)
    structured_metadata: dict[str, Any] = field(default_factory=dict)
    is_likely_spa: bool = False

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def _norm(base_url: str, raw: str) -> str | None:
    v = (raw or "").strip()
    if not v or v.startswith(("#", "data:", "mailto:", "tel:", "javascript:")):
        return None
    joined = urldefrag(urljoin(base_url, v))[0]
    sp = urlsplit(joined)
    if sp.scheme not in ("http", "https") or not sp.hostname:
        return None
    return joined


def parse_sitemap_xml(xml_text: str) -> tuple[list[str], list[str]]:
    """Return (page_urls, child_sitemap_urls) from a sitemap XML document."""
    pages: list[str] = []
    children: list[str] = []
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError:
        return pages, children

    tag_low = root.tag.lower()
    for elem in root.iter():
        if elem.tag.lower().endswith("loc") and elem.text:
            loc = elem.text.strip()
            if not loc:
                continue
            if "sitemapindex" in tag_low:
                children.append(loc)
            else:
                pages.append(loc)
    return pages, children


def discover_from_html(html: str, base_url: str, *, same_host_only: bool = True) -> DiscoveryInventory:
    """Zero-network local HTML discovery using Selectolax + extruct."""
    sp = urlsplit(base_url)
    origin = f"{sp.scheme}://{sp.netloc}"
    base_host = (sp.hostname or "").lower()

    pages: set[str] = set()
    pagination: set[str] = set()
    images: set[str] = set()
    docs: set[str] = set()
    media: set[str] = set()
    models_3d: set[str] = set()
    styles_scripts: set[str] = set()
    apis: set[str] = set()

    def _keep(url: str) -> bool:
        if not same_host_only:
            return True
        return (urlsplit(url).hostname or "").lower() == base_host

    def _classify(url: str, *, rel: str = "") -> None:
        if not _keep(url):
            return
        ext = Path(urlsplit(url).path).suffix.lower()
        if ext in IMAGE_EXTS:
            images.add(url)
        elif ext in DOC_EXTS:
            docs.add(url)
        elif ext in MEDIA_EXTS:
            media.add(url)
        elif ext in MODEL_3D_EXTS:
            models_3d.add(url)
        elif ext in STYLE_SCRIPT_EXTS:
            styles_scripts.add(url)
        elif ext == ".json" or "/api/" in urlsplit(url).path.lower():
            apis.add(url)
        else:
            pages.add(url)
            if "next" in rel.lower() or "prev" in rel.lower() or re.search(r"[?&]page=\d+|/page/\d+", url, re.I):
                pagination.add(url)

    is_spa = False
    if SelectolaxParser is not None:
        tree = SelectolaxParser(html)
        for node in tree.css("a[href], link[href]"):
            href = node.attributes.get("href") or ""
            rel = node.attributes.get("rel") or ""
            u = _norm(base_url, href)
            if u:
                _classify(u, rel=rel)
        for node in tree.css("img, source, video, audio, script, iframe"):
            for attr in ("src", "data-src", "poster"):
                val = node.attributes.get(attr)
                if val:
                    u = _norm(base_url, val)
                    if u:
                        _classify(u)
            for attr in ("srcset", "data-srcset"):
                ss = node.attributes.get(attr) or ""
                for part in ss.split(","):
                    tok = part.strip().split()
                    if tok:
                        u = _norm(base_url, tok[0])
                        if u:
                            _classify(u)
        body_node = tree.body
        body_text = body_node.text(strip=True) if body_node else ""
        script_count = len(tree.css("script"))
        if len(body_text) < 120 and script_count >= 2 and re.search(r'id=["\'](?:root|app|__next)["\']', html, re.I):
            is_spa = True
    else:
        for m in re.finditer(r'\b(?:href|src|data-src|poster)=["\']([^"\']+)["\']', html, re.I):
            u = _norm(base_url, m.group(1))
            if u:
                _classify(u)

    for m in CSS_URL_RE.findall(html):
        u = _norm(base_url, m)
        if u:
            _classify(u)

    for m in API_HINT_RE.findall(html):
        u = _norm(base_url, m)
        if u and _keep(u):
            apis.add(u)

    metadata: dict[str, Any] = {}
    if extruct is not None:
        try:
            raw_meta = extruct.extract(html, base_url=base_url, syntaxes=["json-ld", "opengraph", "microdata"])
            metadata = {k: v for k, v in raw_meta.items() if v}
        except Exception:
            metadata = {}

    return DiscoveryInventory(
        seed_url=base_url,
        origin=origin,
        pages=sorted(pages),
        pagination_links=sorted(pagination),
        images=sorted(images),
        documents=sorted(docs),
        media=sorted(media),
        models_3d=sorted(models_3d),
        styles_scripts=sorted(styles_scripts),
        api_endpoints=sorted(apis),
        structured_metadata=metadata,
        is_likely_spa=is_spa,
    )


async def discover_site(
    client: httpx.AsyncClient,
    seed_url: str,
    *,
    same_host_only: bool = True,
    max_sitemaps: int = 5,
) -> DiscoveryInventory:
    """Full respectful discovery: sitemap.xml + robots sitemap hints + seed page HTML."""
    sp = urlsplit(seed_url)
    origin = f"{sp.scheme}://{sp.netloc}"

    inv = DiscoveryInventory(seed_url=seed_url, origin=origin)
    sitemap_candidates: list[str] = [f"{origin}/sitemap.xml"]

    # Check robots.txt for Sitemap: directives
    try:
        r_rob = await client.get(f"{origin}/robots.txt", follow_redirects=True)
        if r_rob.status_code == 200:
            for line in r_rob.text.splitlines():
                if line.lower().startswith("sitemap:"):
                    sm = line.split(":", 1)[1].strip()
                    if sm and sm not in sitemap_candidates:
                        sitemap_candidates.insert(0, sm)
    except Exception:
        pass

    seen_sm: set[str] = set()
    sitemap_pages: set[str] = set()
    queue_sm = list(sitemap_candidates)
    while queue_sm and len(seen_sm) < max_sitemaps:
        sm_url = queue_sm.pop(0)
        if sm_url in seen_sm:
            continue
        seen_sm.add(sm_url)
        try:
            r_sm = await client.get(sm_url, follow_redirects=True)
            if r_sm.status_code == 200 and "<" in r_sm.text[:500]:
                inv.sitemaps.append(sm_url)
                p_urls, child_sms = parse_sitemap_xml(r_sm.text)
                sitemap_pages.update(p_urls)
                for c in child_sms:
                    if c not in seen_sm:
                        queue_sm.append(c)
        except Exception:
            continue

    # Fetch seed page HTML
    try:
        r_seed = await client.get(seed_url, follow_redirects=True)
        if r_seed.status_code == 200 and ("html" in (r_seed.headers.get("content-type") or "").lower() or "<html" in r_seed.text[:1000].lower()):
            html_inv = discover_from_html(r_seed.text, str(r_seed.url), same_host_only=same_host_only)
            html_inv.sitemaps = inv.sitemaps
            html_inv.pages = sorted(set(html_inv.pages) | sitemap_pages | {seed_url})
            return html_inv
    except Exception:
        pass

    inv.pages = sorted(sitemap_pages | {seed_url})
    return inv
