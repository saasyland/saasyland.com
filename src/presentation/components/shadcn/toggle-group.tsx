import { type ComponentProps, createContext, use, useMemo } from "react"

import type { VariantProps } from "class-variance-authority"
import {
  type ToggleButtonGroupProps,
  type ToggleButtonProps,
  ToggleButtonGroup as ToggleGroupPrimitive,
  ToggleButton as TogglePrimitive,
} from "react-aria-components"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { toggleVariants } from "~/src/presentation/components/shadcn/toggle"

const DEFAULT_SPACING = 2

interface ToggleGroupContextValue extends VariantProps<typeof toggleVariants> {
  spacing: 0 | typeof DEFAULT_SPACING
}

const ToggleGroupContext = createContext<ToggleGroupContextValue>({ spacing: DEFAULT_SPACING })

const ToggleGroup = ({
  children,
  className,
  orientation = "horizontal",
  size,
  spacing = DEFAULT_SPACING,
  variant,
  ...props
}: Omit<ToggleButtonGroupProps, "children"> & Partial<ToggleGroupContextValue> & Pick<ComponentProps<"div">, "children">) => {
  const contextValue = useMemo((): ToggleGroupContextValue => ({ size, spacing, variant }), [size, spacing, variant])

  return (
    <ToggleGroupPrimitive
      className={cn(
        "group/toggle-group flex w-fit flex-row items-center gap-2 rounded-md data-[spacing=0]:gap-0 data-vertical:flex-col data-vertical:items-stretch",
        className,
      )}
      data-size={size}
      data-slot="toggle-group"
      data-spacing={spacing}
      data-variant={variant}
      orientation={orientation}
      {...props}
    >
      <ToggleGroupContext value={contextValue}>{children}</ToggleGroupContext>
    </ToggleGroupPrimitive>
  )
}

const ToggleGroupItem = ({
  children,
  className,
  size = "default",
  variant = "default",
  ...props
}: ToggleButtonProps & VariantProps<typeof toggleVariants>) => {
  const context = use(ToggleGroupContext)
  const resolvedSize = context.size ?? size
  const resolvedVariant = context.variant ?? variant

  return (
    <TogglePrimitive
      className={cn(
        "shrink-0 focus:z-10 focus-visible:z-10",
        {
          "group-data-[spacing=0]/toggle-group:rounded-none group-data-[spacing=0]/toggle-group:px-2 group-data-[spacing=0]/toggle-group:has-data-[icon=inline-end]:pr-1.5 group-data-[spacing=0]/toggle-group:has-data-[icon=inline-start]:pl-1.5 group-data-horizontal/toggle-group:data-[spacing=0]:first:rounded-l-md group-data-vertical/toggle-group:data-[spacing=0]:first:rounded-t-md group-data-horizontal/toggle-group:data-[spacing=0]:last:rounded-r-md group-data-vertical/toggle-group:data-[spacing=0]:last:rounded-b-md group-data-horizontal/toggle-group:data-[spacing=0]:data-[variant=outline]:border-l-0 group-data-vertical/toggle-group:data-[spacing=0]:data-[variant=outline]:border-t-0 group-data-horizontal/toggle-group:data-[spacing=0]:data-[variant=outline]:first:border-l group-data-vertical/toggle-group:data-[spacing=0]:data-[variant=outline]:first:border-t":
            context.spacing === 0,
        },
        toggleVariants({
          size: resolvedSize,
          variant: resolvedVariant,
        }),
        className,
      )}
      data-size={resolvedSize}
      data-slot="toggle-group-item"
      data-spacing={context.spacing}
      data-variant={resolvedVariant}
      {...props}
    >
      {children}
    </TogglePrimitive>
  )
}

export { ToggleGroup, ToggleGroupItem }
