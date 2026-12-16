import { useId, type ReactNode, type SelectHTMLAttributes } from 'react'

export interface GlobalSelectOption {
  value: string
  label: string
}

export interface GlobalSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string
  hint?: string
  error?: string | null
  options?: GlobalSelectOption[]
  children?: ReactNode
}

export function GlobalSelect({
  label,
  hint,
  error,
  options,
  children,
  id,
  required,
  className = '',
  ...selectProps
}: GlobalSelectProps) {
  const generatedId = useId()
  const selectId = id || generatedId
  const errorId = `${selectId}-error`

  return (
    <div className={`kaos-gf-field ${className}`.trim()}>
      <div className="kaos-gf-label-row">
        <label htmlFor={selectId} className="kaos-gf-label">
          {label}
          {required && (
            <span className="kaos-gf-req" aria-hidden="true">
              *
            </span>
          )}
        </label>
        {hint && <span className="kaos-gf-hint">{hint}</span>}
      </div>
      <select
        id={selectId}
        className="kaos-gf-select"
        required={required}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? errorId : undefined}
        {...selectProps}
      >
        {options
          ? options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))
          : children}
      </select>
      {error && (
        <p id={errorId} className="kaos-gf-field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
