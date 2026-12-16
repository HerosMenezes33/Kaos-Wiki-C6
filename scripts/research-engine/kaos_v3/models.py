"""Core domain models and official validation states for KAOS Research Engine V3."""
from __future__ import annotations

from dataclasses import asdict, dataclass, field
from enum import StrEnum
from typing import Any


class ValidationStatus(StrEnum):
    """Official 8-state classification — KAOS Universal Extraction & Validation Standard."""

    VALIDADO = "VALIDADO"
    PARCIALMENTE_VALIDADO = "PARCIALMENTE VALIDADO"
    INCORRETO = "INCORRETO"
    NAO_TESTADO = "NÃO TESTADO"
    PENDENTE = "PENDENTE"
    BLOQUEADO = "BLOQUEADO"
    INDISPONIVEL = "INDISPONÍVEL"
    NAO_APLICAVEL = "NÃO APLICÁVEL"


VALIDATION_STAGES_16: tuple[str, ...] = (
    "01. Identificar objetivo",
    "02. Verificar permissões",
    "03. Inventariar recursos",
    "04. Planejar execução",
    "05. Executar benchmark",
    "06. Extrair",
    "07. Testar integridade",
    "08. Testar estrutura",
    "09. Testar visualmente",
    "10. Testar funcionalidades",
    "11. Identificar falhas",
    "12. Corrigir ou recuperar",
    "13. Retestar",
    "14. Gerar relatório",
    "15. Documentar no Obsidian",
    "16. Atualizar backup técnico",
)


@dataclass
class RouteDecision:
    intent: str
    content_type: str
    primary_adapter: str
    fallback_adapters: list[str]
    tools_selected: list[str]
    reason: str
    allow_bypass: bool = False  # Always False — hard invariant

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class PermissionCheck:
    url: str
    origin: str
    allowed: bool
    robots_status: str
    crawl_delay_s: float = 0.0
    reason: str = ""
    blocked_reason: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class StageValidationResult:
    stage: str
    status: ValidationStatus
    evidence: str
    details: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return {
            "stage": self.stage,
            "status": self.status.value,
            "evidence": self.evidence,
            "details": self.details,
        }


@dataclass
class ExtractionReport:
    target: str
    project_name: str
    mode: str
    started_at: str
    finished_at: str
    overall_status: ValidationStatus
    route: dict[str, Any]
    metrics: dict[str, Any]
    stages: list[dict[str, Any]]
    artifacts: dict[str, str]
    issues: list[str] = field(default_factory=list)
    pending: list[str] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return {
            "target": self.target,
            "project_name": self.project_name,
            "mode": self.mode,
            "started_at": self.started_at,
            "finished_at": self.finished_at,
            "overall_status": self.overall_status.value,
            "route": self.route,
            "metrics": self.metrics,
            "stages": self.stages,
            "artifacts": self.artifacts,
            "issues": self.issues,
            "pending": self.pending,
        }
