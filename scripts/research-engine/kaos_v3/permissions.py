"""Permission & License Engine — strictly respects robots.txt, rate limits, and access boundaries.

Never bypasses authentication, CAPTCHA, WAF challenges, DRM, paywalls, or robots disallow rules.
"""
from __future__ import annotations

from urllib.parse import urlsplit
from urllib.robotparser import RobotFileParser

import httpx

from .models import PermissionCheck

FORBIDDEN_BYPASS_MARKERS: tuple[bytes, ...] = (
    b"cf-browser-verification",
    b"attention required! | cloudflare",
    b"checking your browser before accessing",
    b"g-recaptcha",
    b"h-captcha",
    b"turnstile",
    b"please verify you are a human",
)


class PermissionEngine:
    """Evaluates public URL permissions and detects hard access blocks without bypassing them."""

    def __init__(self, user_agent: str = "KAOS-Research/3.0") -> None:
        self.user_agent = user_agent
        self._robots_cache: dict[str, tuple[RobotFileParser, str, float]] = {}

    async def check_url(self, client: httpx.AsyncClient, url: str) -> PermissionCheck:
        sp = urlsplit(url.strip())
        if sp.scheme not in ("http", "https") or not sp.hostname:
            return PermissionCheck(
                url=url,
                origin="",
                allowed=False,
                robots_status="invalid_url",
                reason="Somente URLs públicas http/https válidas são permitidas.",
                blocked_reason="invalid_url",
            )
        if sp.username or sp.password:
            return PermissionCheck(
                url=url,
                origin=f"{sp.scheme}://{sp.hostname}",
                allowed=False,
                robots_status="credentials_rejected",
                reason="Credenciais embutidas na URL são proibidas.",
                blocked_reason="credentials_in_url",
            )

        origin = f"{sp.scheme}://{sp.netloc}"
        if origin not in self._robots_cache:
            rp = RobotFileParser()
            robots_url = f"{origin}/robots.txt"
            try:
                resp = await client.get(robots_url, follow_redirects=True)
                if resp.status_code == 200:
                    rp.parse(resp.text.splitlines())
                    crawl_delay = float(rp.crawl_delay(self.user_agent) or rp.crawl_delay("*") or 0.0)
                    self._robots_cache[origin] = (rp, "robots_200", crawl_delay)
                elif resp.status_code == 404:
                    rp.parse([])
                    self._robots_cache[origin] = (rp, "robots_404_allow", 0.0)
                else:
                    return PermissionCheck(
                        url=url,
                        origin=origin,
                        allowed=False,
                        robots_status=f"robots_http_{resp.status_code}",
                        reason=f"robots.txt indisponível ({resp.status_code}); política fail-closed.",
                        blocked_reason=f"robots_http_{resp.status_code}",
                    )
            except Exception as exc:
                return PermissionCheck(
                    url=url,
                    origin=origin,
                    allowed=False,
                    robots_status="robots_error",
                    reason=f"Erro ao consultar robots.txt: {exc}",
                    blocked_reason="robots_unreachable",
                )

        rp, r_status, delay = self._robots_cache[origin]
        if not rp.can_fetch(self.user_agent, url):
            return PermissionCheck(
                url=url,
                origin=origin,
                allowed=False,
                robots_status=r_status,
                crawl_delay_s=delay,
                reason="Bloqueado explicitamente por robots.txt.",
                blocked_reason="robots_disallowed",
            )
        return PermissionCheck(
            url=url,
            origin=origin,
            allowed=True,
            robots_status=r_status,
            crawl_delay_s=delay,
            reason="Permitido por robots.txt.",
        )

    @staticmethod
    def detect_block_payload(status_code: int, raw_bytes: bytes) -> str | None:
        if status_code in (401, 403):
            return f"HTTP {status_code} access denied (auth/permission boundary)"
        if status_code == 402:
            return "HTTP 402 payment/paywall required"
        head = raw_bytes[:8192].lower()
        for marker in FORBIDDEN_BYPASS_MARKERS:
            if marker in head:
                return f"Anti-bot/CAPTCHA gate detected ({marker.decode('ascii', errors='ignore')})"
        return None
