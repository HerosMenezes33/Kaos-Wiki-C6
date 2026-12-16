"""Functional Inspector, Formula Research Engine, and Visual Inspector (Playwright + Static fallback)."""
from __future__ import annotations

import re
from pathlib import Path
from typing import Any

from playwright.async_api import async_playwright

FORMULA_SNIPPET_RE = re.compile(
    r"(?:Math\.(?:floor|ceil|round|pow|sqrt|min|max)\s*\([^;\n]{1,120}\)|"
    r"\b(?:function\s+\w*(?:calc|formula|rate|cost|dmg|atk|def|xp|exp)\w*\s*\([^)]*\))|"
    r"(?:return\s+[^;\n]{3,100}[+\-*/][^;\n]{1,80}))",
    re.I,
)


async def inspect_webpage_dynamic(
    url: str,
    *,
    screenshots_dir: Path | None = None,
    timeout_ms: int = 20_000,
) -> dict[str, Any]:
    """Inspect a public webpage using Playwright: interactive controls, public network calls,
    formula patterns in public scripts, measured CSS tokens, and optional desktop/mobile screenshots."""
    network_requests: list[dict[str, Any]] = []
    console_errors: list[str] = []
    screenshots: dict[str, str] = {}

    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        try:
            context = await browser.new_context(viewport={"width": 1440, "height": 900})
            page = await context.new_page()

            page.on(
                "console",
                lambda msg: console_errors.append(msg.text) if msg.type == "error" else None,
            )
            page.on(
                "response",
                lambda resp: network_requests.append(
                    {
                        "url": resp.url,
                        "status": resp.status,
                        "content_type": resp.headers.get("content-type", ""),
                        "resource_type": resp.request.resource_type,
                    }
                ),
            )

            resp = await page.goto(url, wait_until="networkidle", timeout=timeout_ms)
            status = resp.status if resp else 0

            dom_summary = await page.evaluate(
                """() => {
                    const inputs = Array.from(document.querySelectorAll('input, select, textarea')).map(el => ({
                        tag: el.tagName.toLowerCase(),
                        type: el.getAttribute('type') || '',
                        name: el.getAttribute('name') || el.id || '',
                        placeholder: el.getAttribute('placeholder') || '',
                        value: 'value' in el ? String(el.value).slice(0, 60) : '',
                    }));
                    const buttons = Array.from(document.querySelectorAll('button, [role="tab"], [role="button"]'))
                        .map(el => (el.textContent || '').trim())
                        .filter(Boolean)
                        .slice(0, 60);
                    const forms = document.querySelectorAll('form').length;
                    const tables = document.querySelectorAll('table').length;
                    const canvases = document.querySelectorAll('canvas, svg').length;
                    const cs = getComputedStyle(document.body);
                    const h1 = document.querySelector('h1');
                    const h1Cs = h1 ? getComputedStyle(h1) : null;
                    const inlineScripts = Array.from(document.querySelectorAll('script:not([src])'))
                        .map(s => s.textContent || '')
                        .join('\\n');
                    return {
                        title: document.title,
                        forms_count: forms,
                        tables_count: tables,
                        canvases_svgs: canvases,
                        inputs_count: inputs.length,
                        inputs: inputs.slice(0, 50),
                        buttons_count: buttons.length,
                        buttons,
                        overflow_x_desktop: document.documentElement.scrollWidth - document.documentElement.clientWidth,
                        design_tokens: {
                            body_bg: cs.backgroundColor,
                            body_color: cs.color,
                            body_font: cs.fontFamily,
                            body_font_size: cs.fontSize,
                            h1_font: h1Cs ? h1Cs.fontFamily : null,
                            h1_size: h1Cs ? h1Cs.fontSize : null,
                        },
                        inline_script_text: inlineScripts.slice(0, 50000),
                    };
                }"""
            )

            formulas = sorted(set(FORMULA_SNIPPET_RE.findall(dom_summary.pop("inline_script_text", ""))))[:30]

            if screenshots_dir is not None:
                screenshots_dir.mkdir(parents=True, exist_ok=True)
                desk_path = screenshots_dir / "inspect-desktop-1440.png"
                await page.screenshot(path=str(desk_path), full_page=False)
                screenshots["desktop_1440"] = str(desk_path)

                await page.set_viewport_size({"width": 390, "height": 844})
                mob_overflow = await page.evaluate(
                    "() => document.documentElement.scrollWidth - document.documentElement.clientWidth"
                )
                dom_summary["overflow_x_mobile"] = mob_overflow
                mob_path = screenshots_dir / "inspect-mobile-390.png"
                await page.screenshot(path=str(mob_path), full_page=False)
                screenshots["mobile_390"] = str(mob_path)

            api_calls = [
                r
                for r in network_requests
                if r["resource_type"] in ("xhr", "fetch") or "json" in r["content_type"].lower()
            ]
            return {
                "ok": 200 <= status < 400,
                "url": url,
                "http_status": status,
                "dom": dom_summary,
                "public_api_calls": api_calls[:40],
                "network_total": len(network_requests),
                "network_errors": [r for r in network_requests if r["status"] >= 400][:20],
                "console_errors": console_errors[:20],
                "detected_formula_patterns": formulas,
                "screenshots": screenshots,
            }
        finally:
            await browser.close()
