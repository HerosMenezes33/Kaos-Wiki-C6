export interface AdminApiResult<T = Record<string, unknown>> {
  ok: boolean
  status: number
  error?: string
  data?: T
}

export async function adminApi<T = Record<string, unknown>>(
  path: string,
  init?: RequestInit,
): Promise<T & { ok: boolean; status: number; error?: string }> {
  try {
    const resp = await fetch(path, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
      ...init,
    })
    const text = await resp.text()
    let parsed: Record<string, unknown> = {}
    if (text) {
      try {
        parsed = JSON.parse(text) as Record<string, unknown>
      } catch {
        parsed = { error: text.slice(0, 180) }
      }
    }
    return {
      ...(parsed as T),
      ok: Boolean(resp.ok && (parsed.ok !== false)),
      status: resp.status,
      error: typeof parsed.error === 'string' ? parsed.error : (!resp.ok ? `HTTP ${resp.status}` : undefined),
    }
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err instanceof Error ? err.message : 'Falha de rede ao comunicar com o backend administrativo.',
    } as T & { ok: boolean; status: number; error?: string }
  }
}

/**
 * Enforces KAOS zero-hotlink / CSP policy:
 * Only local asset/media paths are permitted for CMS covers and site configs.
 */
export function isSafeLocalMediaPath(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed) return true
  if (/^(https?:|data:|javascript:|vbscript:|\/\/)/i.test(trimmed)) return false
  if (trimmed.includes('..')) return false
  return /^\/(assets|uploads|api\/v1\/public\/media)\/[A-Za-z0-9._\-/]+(\?[A-Za-z0-9=&._\-]+)?$/.test(trimmed)
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Falha ao ler arquivo local.'))
    reader.readAsDataURL(file)
  })
}
