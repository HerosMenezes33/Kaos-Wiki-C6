import { useId, type InputHTMLAttributes } from 'react'

export interface GlobalFormFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  hint?: string
  error?: string | null
}

export function GlobalFormField({
  label,
  hint,
  error,
  id,
  required,
  className = '',
  ...inputProps
}: GlobalFormFieldProps) {
  const generatedId = useId()
  const inputId = id || generatedId
  const errorId = `${inputId}-error`

  return (
    <div className={`kaos-gf-field ${className}`.trim()}>
      <div className="kaos-gf-label-row">
        <label htmlFor={inputId} className="kaos-gf-label">
          {label}
          {required && (
            <span className="kaos-gf-req" aria-hidden="true">
              *
            </span>
          )}
        </label>
        {hint && <span className="kaos-gf-hint">{hint}</span>}
      </div>
      <input
        id={inputId}
        className="kaos-gf-input"
        required={required}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? errorId : undefined}
        {...inputProps}
      />
      {error && (
        <p id={errorId} className="kaos-gf-field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
