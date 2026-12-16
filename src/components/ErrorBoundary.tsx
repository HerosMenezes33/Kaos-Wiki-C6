import { Component, type ErrorInfo, type ReactNode } from 'react'

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Falha não recuperável no KAOS Atlas', error, info)
  }

  render() {
    if (this.state.failed) {
      return (
        <main className="fatal-error" role="alert">
          <p className="eyebrow">KAOS ATLAS</p>
          <h1>Não foi possível abrir a database.</h1>
          <p>Recarregue a página. Se o problema persistir, restaure uma compilação anterior.</p>
          <button type="button" onClick={() => window.location.reload()}>Recarregar</button>
        </main>
      )
    }
    return this.props.children
  }
}
