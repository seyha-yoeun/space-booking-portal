/**
 * Nuxt UI theme for Concept A. Semantic colours are set as CSS variables in
 * assets/css/main.css (light, and `.dark` for the console and the member app's
 * dark mode); this file tunes component geometry: ink buttons, 6 px controls,
 * 8 px containers, hairlines instead of shadows. Control outlines use the
 * `control` colour, a step stronger than container hairlines, so inputs and
 * outline buttons stand off the page in both themes.
 *
 * Sizes used across the app:
 *  - member (light): buttons and inputs `lg` (40 px); the dock CTA `xl` (44 px)
 *  - staff (dark):   buttons `sm` (28 px) or `md` (32 px); inputs `sm`/`md`
 */
export default defineAppConfig({
  ui: {
    colors: {
      primary: 'neutral',
      secondary: 'neutral',
      info: 'blue',
      success: 'green',
      warning: 'amber',
      error: 'red',
      neutral: 'neutral',
    },

    icons: {
      loading: 'i-lucide-loader-circle',
    },

    button: {
      slots: {
        base: 'transition-[color,background-color,box-shadow] duration-150 disabled:opacity-45 aria-disabled:opacity-45',
      },
      variants: {
        size: {
          xs: { base: 'h-6 py-0 px-2 text-xs gap-1' },
          sm: { base: 'h-7 py-0 px-2.5 text-[0.8125rem] gap-1.5', leadingIcon: 'size-3.5', trailingIcon: 'size-3.5' },
          md: { base: 'h-8 py-0 px-3 text-[0.8125rem] gap-1.5', leadingIcon: 'size-4', trailingIcon: 'size-4' },
          lg: { base: 'h-10 py-0 px-4 text-sm gap-2', leadingIcon: 'size-4', trailingIcon: 'size-4' },
          xl: { base: 'h-11 py-0 px-5 text-[0.9375rem] gap-2.5', leadingIcon: 'size-[18px]', trailingIcon: 'size-[18px]' },
        },
      },
      compoundVariants: [
        { color: 'primary', variant: 'solid', class: 'font-semibold hover:bg-primary/85 active:bg-primary/80' },
        { color: 'neutral', variant: 'outline', class: 'ring-control hover:ring-control-hover hover:bg-muted active:bg-elevated' },
        { color: 'neutral', variant: 'ghost', class: 'text-toned hover:text-default hover:bg-elevated active:bg-accented' },
        { color: 'error', variant: 'outline', class: 'ring-error/35' },
        // Icon-only buttons stay square at every height.
        { size: 'xs', square: true, class: 'w-6 px-0 justify-center' },
        { size: 'sm', square: true, class: 'w-7 px-0 justify-center' },
        { size: 'md', square: true, class: 'w-8 px-0 justify-center' },
        { size: 'lg', square: true, class: 'w-10 px-0 justify-center' },
        { size: 'xl', square: true, class: 'w-11 px-0 justify-center' },
      ],
      defaultVariants: {
        color: 'primary',
        size: 'md',
      },
    },

    input: {
      slots: {
        base: 'transition-[box-shadow,color] duration-150',
      },
      variants: {
        size: {
          sm: { base: 'h-7 py-0 text-[0.8125rem]' },
          md: { base: 'h-8 py-0 text-[0.8125rem]' },
          // 16 px on phones so iOS does not zoom into the field.
          lg: { base: 'h-10 py-0 px-3 text-base sm:text-sm' },
          xl: { base: 'h-11 py-0 px-3.5 text-base' },
        },
      },
      compoundVariants: [
        { color: 'primary', variant: 'outline', class: 'ring-control hover:ring-control-hover focus-visible:ring-1 focus-visible:ring-inverted focus-visible:shadow-[0_0_0_3px_var(--sb-focus-halo)]' },
        { color: 'error', highlight: true, class: 'focus-visible:shadow-[0_0_0_3px_color-mix(in_oklab,var(--ui-error)_14%,transparent)]' },
      ],
    },

    select: {
      variants: {
        size: {
          sm: { base: 'h-7 py-0 text-[0.8125rem]' },
          md: { base: 'h-8 py-0 text-[0.8125rem]' },
          lg: { base: 'h-10 py-0 px-3 text-base sm:text-sm' },
        },
      },
      compoundVariants: [
        { color: 'primary', variant: 'outline', class: 'ring-control hover:ring-control-hover focus-visible:ring-1 focus-visible:ring-inverted focus-visible:shadow-[0_0_0_3px_var(--sb-focus-halo)]' },
      ],
    },

    selectMenu: {
      variants: {
        size: {
          sm: { base: 'h-7 py-0 text-[0.8125rem]' },
          md: { base: 'h-8 py-0 text-[0.8125rem]' },
          lg: { base: 'h-10 py-0 px-3 text-base sm:text-sm' },
        },
      },
      compoundVariants: [
        { color: 'primary', variant: 'outline', class: 'ring-control hover:ring-control-hover focus-visible:ring-1 focus-visible:ring-inverted focus-visible:shadow-[0_0_0_3px_var(--sb-focus-halo)]' },
      ],
    },

    textarea: {
      compoundVariants: [
        { color: 'primary', variant: 'outline', class: 'ring-control hover:ring-control-hover focus-visible:ring-1 focus-visible:ring-inverted focus-visible:shadow-[0_0_0_3px_var(--sb-focus-halo)]' },
      ],
    },

    pinInput: {
      compoundVariants: [
        { color: 'primary', variant: 'outline', class: 'ring-control hover:ring-control-hover focus-visible:ring-1 focus-visible:ring-inverted focus-visible:shadow-[0_0_0_3px_var(--sb-focus-halo)]' },
      ],
    },

    checkbox: {
      slots: {
        base: 'ring-control',
      },
    },

    radioGroup: {
      slots: {
        base: 'ring-control',
      },
    },

    switch: {
      slots: {
        base: 'data-[state=unchecked]:bg-control',
      },
    },

    formField: {
      slots: {
        label: 'text-[0.8125rem] font-medium text-highlighted',
        description: 'text-[0.8125rem] text-muted',
        help: 'mt-1.5 text-xs text-muted',
        error: 'mt-1.5 text-xs text-error',
        hint: 'text-xs text-muted',
      },
    },

    modal: {
      slots: {
        overlay: 'bg-black/40 dark:bg-black/70',
        content: 'ring-0 shadow-(--sb-overlay-shadow) divide-y divide-default',
        header: 'px-5 py-4 sm:px-6 min-h-0',
        body: 'px-5 py-5 sm:px-6',
        footer: 'px-5 py-4 sm:px-6 justify-end gap-2',
        title: 'text-base font-semibold tracking-[-0.01em] text-highlighted',
        description: 'mt-1 text-[0.8125rem] text-muted',
      },
    },

    slideover: {
      slots: {
        overlay: 'bg-black/30 dark:bg-black/60',
        content: 'sm:ring-0 sm:shadow-(--sb-overlay-shadow) divide-y divide-default',
        header: 'px-5 py-4 min-h-0',
        body: 'px-5 py-5',
        footer: 'px-5 py-4 justify-end gap-2',
        title: 'text-base font-semibold tracking-[-0.01em] text-highlighted',
        description: 'mt-1 text-[0.8125rem] text-muted',
      },
    },

    drawer: {
      slots: {
        overlay: 'bg-black/30 dark:bg-black/60',
        content: 'ring-0 shadow-(--sb-overlay-shadow)',
      },
    },

    popover: {
      slots: {
        content: 'ring-accented shadow-(--sb-overlay-shadow) rounded-lg',
      },
    },

    dropdownMenu: {
      slots: {
        content: 'ring-accented shadow-(--sb-overlay-shadow) rounded-lg',
        item: 'before:rounded-md',
        itemLabel: 'text-[0.8125rem]',
      },
    },

    tooltip: {
      slots: {
        content: 'bg-inverted text-inverted ring-0 shadow-none rounded-md h-auto px-2.5 py-1.5 text-xs leading-[17px]',
        arrow: 'fill-inverted stroke-transparent',
      },
    },

    toast: {
      slots: {
        root: 'rounded-lg ring-accented shadow-(--sb-overlay-shadow)',
        title: 'text-[0.8125rem] font-semibold text-highlighted',
        description: 'text-[0.8125rem] text-toned',
      },
    },

    badge: {
      slots: {
        base: 'font-medium rounded-[5px]',
      },
    },

    kbd: {
      base: 'font-sans font-normal text-muted ring-accented',
    },

    tabs: {
      slots: {
        trigger: 'font-medium',
      },
    },

    skeleton: {
      base: 'rounded-md bg-elevated',
    },

    separator: {
      slots: {
        border: 'border-default',
      },
    },
  },
})
