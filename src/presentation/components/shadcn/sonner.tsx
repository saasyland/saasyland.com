import { useTheme } from "@wrksz/themes/client"
import { CircleCheckIcon, InfoIcon, Loader2Icon, OctagonXIcon, TriangleAlertIcon } from "lucide-react"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { useTranslations } from "use-intl/react"

import { THEME } from "~/src/presentation/theme"

const TOASTER_ICONS = {
  error: <OctagonXIcon className="size-4" />,
  info: <InfoIcon className="size-4" />,
  loading: <Loader2Icon className="size-4 animate-spin" />,
  success: <CircleCheckIcon className="size-4" />,
  warning: <TriangleAlertIcon className="size-4" />,
} as const

const TOAST_OPTIONS = {
  classNames: {
    toast: "border-border bg-popover text-popover-foreground",
  },
} as const

const TOASTER_LAYER = { zIndex: "var(--z-index-toast)" } as const

const Toaster = (props: Readonly<ToasterProps>) => {
  const { theme = THEME.DEFAULT_THEME } = useTheme()
  const t = useTranslations("components.shadcn.sonner")

  return (
    <Sonner
      className="toaster group [--border-radius:var(--radius)] [--normal-bg:var(--popover)] [--normal-border:var(--border)] [--normal-text:var(--popover-foreground)]"
      containerAriaLabel={t("label")}
      icons={TOASTER_ICONS}
      style={TOASTER_LAYER}
      theme={theme}
      toastOptions={TOAST_OPTIONS}
      {...props}
    />
  )
}

export { Toaster }
