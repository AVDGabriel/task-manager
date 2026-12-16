// Copied from @avdgabriel/styleguide src/jsx.d.ts: React typings for <sg-*> web components.
import type { DOMAttributes } from 'react'

type CustomElementProps<T = HTMLElement> = DOMAttributes<T> & {
  class?: string
  className?: string
  style?: any
  id?: string
  slot?: string
  [key: string]: any
}

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'sg-button': CustomElementProps & {
        variant?: 'primary' | 'secondary' | 'ghost' | 'outline' | 'danger' | 'link'
        size?: 'sm' | 'md' | 'lg'
        disabled?: boolean
        block?: boolean
        type?: 'button' | 'submit' | 'reset'
      }
      'sg-badge': CustomElementProps & {
        tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'teal' | 'blue' | 'purple'
        size?: 'sm' | 'md'
      }
      'sg-icon': CustomElementProps & {
        name?: string
        size?: string | number
        filled?: boolean
      }
      'sg-chip': CustomElementProps & {
        pressed?: boolean
        disabled?: boolean
      }
      'sg-input': CustomElementProps & {
        value?: string
        placeholder?: string
        type?: string
        name?: string
        label?: string
        hint?: string
        min?: string
        max?: string
        step?: string
        maxlength?: number
        autocomplete?: string
        inputmode?: string
        mono?: boolean
        invalid?: boolean
        disabled?: boolean
        required?: boolean
      }
      'sg-textarea': CustomElementProps & {
        value?: string
        placeholder?: string
        name?: string
        label?: string
        hint?: string
        rows?: number
        maxlength?: number
        counter?: boolean
        resize?: 'vertical' | 'none'
        mono?: boolean
        invalid?: boolean
        disabled?: boolean
        required?: boolean
      }
      'sg-color-input': CustomElementProps & {
        value?: string
        label?: string
        hint?: string
        disabled?: boolean
      }
      'sg-range': CustomElementProps & {
        value?: number
        min?: number
        max?: number
        step?: number
        label?: string
        unit?: string
        hint?: string
        disabled?: boolean
      }
      'sg-segmented': CustomElementProps & {
        value?: string
        label?: string
        size?: 'sm' | 'md'
        block?: boolean
        disabled?: boolean
      }
      'sg-tile': CustomElementProps & {
        icon?: string
        description?: string
        pressed?: boolean
        disabled?: boolean
      }
      'sg-file-input': CustomElementProps & {
        accept?: string
        label?: string
        hint?: string
        multiple?: boolean
        invalid?: boolean
        disabled?: boolean
      }
      'sg-progress': CustomElementProps & {
        value?: number
        max?: number
        label?: string
        hint?: string
        tone?: 'primary' | 'success' | 'warning' | 'danger'
        size?: 'sm' | 'md'
        'show-value'?: boolean
        fraction?: boolean
      }
      'sg-sortable-list': CustomElementProps & {
        label?: string
        hint?: string
        removable?: boolean
        disabled?: boolean
      }
      'sg-thumb-grid': CustomElementProps & {
        label?: string
        hint?: string
        selectable?: boolean
        sortable?: boolean
        disabled?: boolean
      }
      'sg-spinner': CustomElementProps & {
        variant?: 'snake' | 'bricks' | 'blocks'
        size?: 'sm' | 'md' | 'lg'
        label?: string
        'show-label'?: boolean
      }
      'sg-select': CustomElementProps & {
        value?: string
        label?: string
        hint?: string
        disabled?: boolean
        block?: boolean
      }
      'sg-multiselect': CustomElementProps & {
        label?: string
        hint?: string
        placeholder?: string
        'empty-label'?: string
        'clear-label'?: string
        'summary-label'?: string
        'max-summary'?: number
        disabled?: boolean
        block?: boolean
      }
      'sg-modal': CustomElementProps & {
        open?: boolean
        heading?: string
      }
      'sg-tabs': CustomElementProps & {
        tabs?: string
        value?: string
      }
      'sg-card': CustomElementProps & {
        variant?: 'default' | 'raised' | 'sunken' | 'outline'
        padding?: 'none' | 'sm' | 'md' | 'lg'
      }
      'sg-accordion': CustomElementProps & {
        summary?: string
        open?: boolean
      }
      'sg-alert': CustomElementProps & {
        tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger'
        variant?: 'subtle' | 'outline' | 'solid'
        heading?: string
        icon?: string
        dismissible?: boolean
      }
      'sg-toast': CustomElementProps & {
        tone?: 'info' | 'success' | 'warning' | 'danger'
        heading?: string
        message?: string
        duration?: number
        dismissible?: boolean
        open?: boolean
        onDismiss?: (e: CustomEvent) => void
      }
      'sg-code': CustomElementProps & {
        block?: boolean
        copyable?: boolean
        tone?: 'neutral' | 'teal' | 'danger'
        size?: 'sm' | 'md'
        value?: string
      }
      'sg-empty-state': CustomElementProps & {
        heading?: string
        description?: string
        icon?: string
      }
      'sg-checkbox': CustomElementProps & {
        checked?: boolean
        disabled?: boolean
        name?: string
        value?: string
      }
      'sg-stat': CustomElementProps & {
        label?: string
        value?: string
        helper?: string
        unit?: string
        tone?: 'neutral' | 'teal' | 'primary'
      }
      'sg-poly-carousel': CustomElementProps & {
        label?: string
        value?: number
        interval?: number
        ratio?: number
        paused?: boolean
        'previous-label'?: string
        'next-label'?: string
        'pause-label'?: string
        'play-label'?: string
        'photo-label'?: string
      }
      'sg-bar-chart': CustomElementProps & {
        label?: string
        unit?: string
        locale?: string
        'empty-text'?: string
        'table-label'?: string
        'chart-label'?: string
        'hide-table-toggle'?: boolean
        height?: number
      }
      'sg-retro-console': CustomElementProps & {
        title?: string
        tone?: 'blue' | 'yellow' | 'gray' | 'teal' | 'red' | 'black'
        actionLabel?: string
        actionStatus?: string
        dpadUpLabel?: string
        dpadDownLabel?: string
        dpadLeftLabel?: string
        dpadRightLabel?: string
        soundLabel?: string
        startPauseLabel?: string
        powerLabel?: string
        resetLabel?: string
      }
    }
  }
}
