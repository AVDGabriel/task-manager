import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'

/**
 * Thin React adapters for the styleguide form controls (same as operational-dashboard).
 * React 18 does not wire onChange / property values on custom elements, so we sync the
 * `value` property and listen to the composed DOM `input` / `change` events ourselves.
 * The inner <input> lives in a shadow root, so Enter does not submit a light-DOM <form>:
 * use `onEnter` instead.
 */

type ValueEl = HTMLElement & { value: string }

function useValueSync(value: string, onValue: ((v: string) => void) | undefined, events: string[]) {
  const ref = useRef<ValueEl>(null)
  const cb = useRef(onValue)
  cb.current = onValue

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const handler = (e: Event) => cb.current?.((e.target as ValueEl).value)
    events.forEach((ev) => el.addEventListener(ev, handler))
    return () => events.forEach((ev) => el.removeEventListener(ev, handler))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (ref.current && ref.current.value !== value) ref.current.value = value
  })
  return ref
}

/** Calls `fn` on Enter / blur, read from the latest render. */
function useDomEvent(ref: React.RefObject<HTMLElement>, event: string, fn: ((e: Event) => void) | undefined) {
  const cb = useRef(fn)
  cb.current = fn
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const handler = (e: Event) => cb.current?.(e)
    el.addEventListener(event, handler)
    return () => el.removeEventListener(event, handler)
  }, [ref, event])
}

export function SgInputField({
  value,
  onValue,
  onEnter,
  onFocus,
  prefixIcon,
  className,
  style,
  autofocus,
  mono,
  ...attrs
}: {
  value: string
  onValue?: (v: string) => void
  onEnter?: () => void
  onFocus?: () => void
  prefixIcon?: string
  className?: string
  style?: CSSProperties
  autofocus?: boolean
  mono?: boolean
  type?: string
  label?: string
  placeholder?: string
  title?: string
  'aria-label'?: string
}) {
  const ref = useValueSync(value, onValue, ['input', 'change'])
  useDomEvent(ref, 'keydown', (e) => {
    if ((e as KeyboardEvent).key === 'Enter' && onEnter) {
      e.preventDefault()
      onEnter()
    }
  })
  useDomEvent(ref, 'focusin', onFocus ? () => onFocus() : undefined)
  useEffect(() => {
    if (autofocus) (ref.current as unknown as { focus?: () => void })?.focus?.()
  }, [autofocus, ref])
  return (
    <sg-input
      ref={ref as never}
      class={className}
      mono={mono || undefined}
      {...attrs}
      style={{ display: 'block', minWidth: 0, ...style }}
    >
      {prefixIcon && (
        <span slot="prefix">
          <sg-icon name={prefixIcon} size="16"></sg-icon>
        </span>
      )}
    </sg-input>
  )
}

export function SgTextareaField({
  value,
  onValue,
  className,
  ...attrs
}: {
  value: string
  onValue?: (v: string) => void
  className?: string
  label?: string
  rows?: number
  placeholder?: string
  'aria-label'?: string
}) {
  const ref = useValueSync(value, onValue, ['input', 'change'])
  return <sg-textarea ref={ref as never} class={className} {...attrs} style={{ display: 'block', minWidth: 0 }} />
}

export function SgSelectField({
  value,
  onValue,
  label,
  block,
  children,
  ...attrs
}: {
  value: string
  onValue: (v: string) => void
  label?: string
  block?: boolean
  title?: string
  'aria-label'?: string
  children: ReactNode
}) {
  const ref = useValueSync(value, onValue, ['change'])
  return (
    <sg-select ref={ref as never} label={label} block={block || undefined} {...attrs}>
      {children}
    </sg-select>
  )
}

/** A styleguide icon. `filled` fills the shape (selected star). */
export function Icon({
  name,
  size = 16,
  filled,
  className,
  style,
}: {
  name: string
  size?: number
  filled?: boolean
  className?: string
  style?: CSSProperties
}) {
  return <sg-icon name={name} size={size} filled={filled || undefined} class={className} style={style} aria-hidden="true" />
}
