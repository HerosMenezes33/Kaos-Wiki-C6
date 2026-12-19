import type { ReactNode } from 'react'

export interface KaosContentContainerProps {
  id?: string
  className?: string
  children: ReactNode
  'aria-label'?: string
  'data-testid'?: string
}

/**
 * KAOS Global Content Container
 * Unifica categorias, ferramentas contextuais, filtros, busca, paginação e listagens
 * dentro de um único contêiner com borda, padding, largura e divisores internos padronizados.
 * O banner principal (GlobalContextualHeroHeader) permanece independente acima deste contêiner.
 */
export function KaosContentContainer({
  id,
  className = '',
  children,
  'aria-label': ariaLabel,
  'data-testid': dataTestId = 'kaos-content-container',
}: KaosContentContainerProps) {
  return (
    <div
      id={id}
      className={`kaos-content-container ${className}`.trim()}
      aria-label={ariaLabel}
      data-testid={dataTestId}
    >
      {children}
    </div>
  )
}

export interface KaosContentSectionProps {
  id?: string
  className?: string
  flush?: boolean
  children: ReactNode
  'aria-label'?: string
  'data-testid'?: string
}

/**
 * Seção interna do KaosContentContainer separada por divisor horizontal discreto.
 */
export function KaosContentSection({
  id,
  className = '',
  flush = false,
  children,
  'aria-label': ariaLabel,
  'data-testid': dataTestId,
}: KaosContentSectionProps) {
  return (
    <div
      id={id}
      className={`kaos-content-section ${flush ? 'is-flush' : ''} ${className}`.trim()}
      aria-label={ariaLabel}
      data-testid={dataTestId}
    >
      {children}
    </div>
  )
}
