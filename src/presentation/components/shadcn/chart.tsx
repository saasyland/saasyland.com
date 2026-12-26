import type { ComponentProps } from "react"

import { ResponsiveContainer } from "recharts"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

const INITIAL_DIMENSION = { height: 200, width: 320 } as const

const ChartContainer = ({
  children,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & Pick<ComponentProps<typeof ResponsiveContainer>, "children">) => (
  <div
    className={cn(
      "flex aspect-video justify-center text-spec [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-border/50 [&_.recharts-curve.recharts-tooltip-cursor]:stroke-border [&_.recharts-dot[stroke='#fff']]:stroke-transparent [&_.recharts-layer]:outline-hidden [&_.recharts-polar-grid_[stroke='#ccc']]:stroke-border [&_.recharts-radial-bar-background-sector]:fill-muted [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-muted [&_.recharts-reference-line_[stroke='#ccc']]:stroke-border [&_.recharts-sector]:outline-hidden [&_.recharts-sector[stroke='#fff']]:stroke-transparent [&_.recharts-surface]:outline-hidden",
      className,
    )}
    data-slot="chart"
    {...props}
  >
    <ResponsiveContainer initialDimension={INITIAL_DIMENSION}>{children}</ResponsiveContainer>
  </div>
)

export { ChartContainer }
