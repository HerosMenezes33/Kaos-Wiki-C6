import { useId, type TextareaHTMLAttributes } from 'react'

export interface GlobalTextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  hint?: string
  error?: string | null
  showCounter?: boolean
}

export function GlobalTextarea({
  label,
  hint,
  error,
  showCounter = false,
  id,
  required,
  maxLength,
  value,
  className = '',
  rows = 5,
  ...textareaProps
}: GlobalTextareaProps) {
  const generatedId = useId()
  const textareaId = id || generatedId
  const errorId = `${textareaId}-error`
  const currentLen = typeof value === 'string' ? value.length : 0

  return (
    <div className={`kaos-gf-field ${className}`.trim()}>
      {(label || hint) && (
        <div className="kaos-gf-label-row">
          {label ? (
            <label htmlFor={textareaId} className="kaos-gf-label">
              {label}
              {required && (
                <span className="kaos-gf-req" aria-hidden="true">
                  *
                </span>
              )}
            </label>
          ) : (
            <span />
          )}
          {hint && <span className="kaos-gf-hint">{hint}</span>}
        </div>
      )}
      <textarea
        id={textareaId}
        className="kaos-gf-textarea"
        rows={rows}
        required={required}
        maxLength={maxLength}
        value={value}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? errorId : undefined}
        {...textareaProps}
      />
      {showCounter && maxLength && (
        <span className="kaos-gf-char-count">
          {currentLen}/{maxLength}
        </span>
      )}
      {error && (
        <p id={errorId} className="kaos-gf-field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
