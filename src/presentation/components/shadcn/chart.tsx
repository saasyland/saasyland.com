import { type CSSProperties, type ComponentProps, type ComponentType, type ReactNode, createContext, use, useId, useMemo } from "react"

import {
  type DefaultLegendContentProps,
  type DefaultTooltipContentProps,
  Legend,
  ResponsiveContainer,
  Tooltip,
  type TooltipValueType,
} from "recharts"
import { useFormatter } from "use-intl/react"

import { cn } from "~/src/lib/cn"
import { isRenderable } from "~/src/lib/renderable-node"

const THEME_ENTRIES = [
  { name: "dark", prefix: ".dark" },
  { name: "light", prefix: "" },
] as const

const NO_ITEMS = [] as const
const INITIAL_DIMENSION = { height: 200, width: 320 } as const

type TooltipNameType = number | string
type ThemeName = (typeof THEME_ENTRIES)[number]["name"]
type ChartTheme = Record<ThemeName, string>

type ChartConfig = Record<
  string,
  {
    icon?: ComponentType
    label?: ReactNode
  } & ({ color?: string; theme?: never } | { color?: never; theme: ChartTheme })
>

interface ChartContextProps {
  config: ChartConfig
}

const ChartContext = createContext<ChartContextProps | undefined>(undefined)

const useChart = () => {
  const context = use(ChartContext)

  if (!context) {
    throw new Error("useChart must be used within a <ChartContainer />")
  }

  return context
}

const isNonNullObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && Boolean(value)

const textOf = (value: unknown): string | undefined => {
  if (typeof value !== "string") {
    return
  }

  return value
}

const textPropertyOf = ({ key, value }: { readonly key: string; readonly value: unknown }): string | undefined => {
  if (!isNonNullObject(value)) {
    return
  }

  return textOf(value[key])
}

const itemColorOf = ({ color, payload }: { readonly color?: unknown; readonly payload?: unknown }): string | undefined =>
  textPropertyOf({ key: "fill", value: payload }) ?? textOf(color)

const isDisplayKey = (value: unknown): value is string | number =>
  typeof value === "number" || (typeof value === "string" && value.length > 0)

const displayKey = (candidates: readonly unknown[]): string => String(candidates.find((candidate) => isDisplayKey(candidate)) ?? "value")

const itemConfigOf = ({
  config,
  item,
  key,
}: {
  readonly config: ChartConfig
  readonly item: { readonly payload?: unknown }
  readonly key: string
}) => {
  const configKey = textPropertyOf({ key, value: item }) ?? textPropertyOf({ key, value: item.payload }) ?? key

  return config[configKey] ?? config[key]
}

const ChartContainer = ({
  children,
  className,
  config,
  id,
  initialDimension = INITIAL_DIMENSION,
  ...props
}: ComponentProps<"div"> & {
  children: ComponentProps<typeof ResponsiveContainer>["children"]
  config: ChartConfig
  initialDimension?: {
    height: number
    width: number
  }
}) => {
  const uniqueId = useId()
  const chartId = `chart-${id ?? uniqueId.replaceAll(":", "")}`
  const contextValue = useMemo(() => ({ config }), [config])

  return (
    <ChartContext.Provider value={contextValue}>
      <div
        className={cn(
          "flex aspect-video justify-center text-spec [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-border/50 [&_.recharts-curve.recharts-tooltip-cursor]:stroke-border [&_.recharts-dot[stroke='#fff']]:stroke-transparent [&_.recharts-layer]:outline-hidden [&_.recharts-polar-grid_[stroke='#ccc']]:stroke-border [&_.recharts-radial-bar-background-sector]:fill-muted [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-muted [&_.recharts-reference-line_[stroke='#ccc']]:stroke-border [&_.recharts-sector]:outline-hidden [&_.recharts-sector[stroke='#fff']]:stroke-transparent [&_.recharts-surface]:outline-hidden",
          className,
        )}
        data-chart={chartId}
        data-slot="chart"
        {...props}
      >
        <ChartStyle config={config} id={chartId} />
        <ResponsiveContainer initialDimension={initialDimension}>{children}</ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  )
}

const colorDeclarations = ({ config, theme }: { readonly config: ChartConfig; readonly theme: ThemeName }): string =>
  Object.entries(config)
    .map(([key, { color = "", theme: colors }]) => ({ color: colors?.[theme] ?? color, key }))
    .filter(({ color }) => color.length > 0)
    .map(({ color, key }) => `  --color-${key}: ${color};`)
    .join("\n")

const chartStyles = ({ config, id }: { readonly config: ChartConfig; readonly id: string }): string =>
  THEME_ENTRIES.map(({ name, prefix }) => ({ declarations: colorDeclarations({ config, theme: name }), prefix }))
    .filter(({ declarations }) => declarations.length > 0)
    .map(({ declarations, prefix }) => `${prefix} [data-chart=${id}] {\n${declarations}\n}`)
    .join("\n")

const ChartStyle = ({ config, id }: Readonly<{ config: ChartConfig; id: string }>) => {
  const styles = chartStyles({ config, id })

  if (styles.length === 0) {
    return
  }

  return <style>{styles}</style>
}

const ChartTooltip = Tooltip

const ChartTooltipContent = ({
  active = false,
  className,
  color,
  formatter,
  hideIndicator = false,
  hideLabel = false,
  indicator = "dot",
  label,
  labelClassName,
  labelFormatter,
  labelKey = "",
  nameKey = "",
  payload = NO_ITEMS,
}: ComponentProps<typeof Tooltip> &
  ComponentProps<"div"> & {
    hideIndicator?: boolean
    hideLabel?: boolean
    indicator?: "line" | "dot" | "dashed"
    labelKey?: string
    nameKey?: string
  } & Omit<DefaultTooltipContentProps<TooltipValueType, TooltipNameType>, "accessibilityLayer">) => {
  const { config } = useChart()
  const format = useFormatter()
  const [firstItem] = payload

  if (!active || !firstItem) {
    return
  }

  const itemLabel = itemConfigOf({ config, item: firstItem, key: displayKey([labelKey, firstItem.dataKey, firstItem.name]) })?.label
  const ownLabel = typeof label === "string" && labelKey.length === 0 ? (config[label]?.label ?? label) : itemLabel
  const labelContent = labelFormatter ? labelFormatter(ownLabel, payload) : ownLabel
  const tooltipLabel = !hideLabel && isRenderable(labelContent) && <div className={cn("font-medium", labelClassName)}>{labelContent}</div>
  const nestLabel = payload.length === 1 && indicator !== "dot"

  return (
    <div
      className={cn(
        "grid min-w-32 items-start gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-spec shadow-xl",
        className,
      )}
    >
      {!nestLabel && tooltipLabel}
      <div className="grid gap-1.5">
        {payload
          .filter((item) => item.type !== "none")
          .map((item, index) => {
            const { dataKey, name, value = "" } = item
            const itemConfig = itemConfigOf({ config, item, key: displayKey([nameKey, name, dataKey]) })
            const Icon = itemConfig?.icon
            const indicatorColor = color ?? itemColorOf(item)
            const indicatorStyle: CSSProperties & Record<`--${string}`, string | undefined> = {
              "--color-bg": indicatorColor,
              "--color-border": indicatorColor,
            }
            const valueText = typeof value === "number" ? format.number(value) : String(value)

            return (
              <div
                className={cn("flex w-full flex-wrap items-stretch gap-2 [&>svg]:h-2.5 [&>svg]:w-2.5 [&>svg]:text-muted-foreground", {
                  "items-center": indicator === "dot",
                })}
                key={displayKey([dataKey, name, index])}
              >
                {formatter?.(value, name, item, index, payload)}
                {!formatter && (
                  <>
                    {Icon && <Icon />}
                    {!Icon && !hideIndicator && (
                      <div
                        className={cn("shrink-0 rounded-sm border-(--color-border) bg-(--color-bg)", {
                          "h-2.5 w-2.5": indicator === "dot",
                          "my-0.5": nestLabel && indicator === "dashed",
                          "w-0 border-[1.5px] border-dashed bg-transparent": indicator === "dashed",
                          "w-1": indicator === "line",
                        })}
                        style={indicatorStyle}
                      />
                    )}
                    <div className={cn("flex flex-1 justify-between leading-none", { "items-center": !nestLabel, "items-end": nestLabel })}>
                      <div className="grid gap-1.5">
                        {nestLabel && tooltipLabel}
                        <span className="text-muted-foreground">{itemConfig?.label ?? name}</span>
                      </div>
                      {valueText.length > 0 && <span className="font-medium text-foreground tabular-nums">{valueText}</span>}
                    </div>
                  </>
                )}
              </div>
            )
          })}
      </div>
    </div>
  )
}

const ChartLegend = Legend

const ChartLegendContent = ({
  className,
  hideIcon = false,
  nameKey = "",
  payload = NO_ITEMS,
  verticalAlign = "bottom",
  position = verticalAlign,
}: ComponentProps<"div"> & {
  hideIcon?: boolean
  nameKey?: string
  payload?: DefaultLegendContentProps["payload"]
  position?: string
  verticalAlign?: "bottom" | "middle" | "top"
}) => {
  const { config } = useChart()
  const isTop = position === "top" || position.startsWith("insideTop")

  if (payload.length === 0) {
    return
  }

  return (
    <div className={cn("flex items-center justify-center gap-4", { "pb-3": isTop, "pt-3": !isTop }, className)}>
      {payload
        .filter((item) => item.type !== "none")
        .map((item) => {
          const key = displayKey([nameKey, item.dataKey])
          const itemConfig = itemConfigOf({ config, item, key })
          const Icon = itemConfig?.icon

          return (
            <div
              className="flex items-center gap-1.5 [&>svg]:h-3 [&>svg]:w-3 [&>svg]:text-muted-foreground"
              key={displayKey([item.dataKey, item.value, key])}
            >
              {Icon && !hideIcon && <Icon />}
              {(!Icon || hideIcon) && <div className="h-2 w-2 shrink-0 rounded-sm" style={{ backgroundColor: item.color }} />}
              {itemConfig?.label}
            </div>
          )
        })}
    </div>
  )
}

export { ChartContainer, ChartLegend, ChartLegendContent, ChartStyle, ChartTooltip, ChartTooltipContent, type ChartConfig }
