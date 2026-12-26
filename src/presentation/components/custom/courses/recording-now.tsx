import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

export const RecordingNow = ({ className, ...props }: Omit<ComponentProps<"span">, "children">): JSX.Element => {
  const t = useTranslations("components.custom.course-facts")

  return (
    <span className={cn("inline-flex items-center gap-2 text-ring", className)} {...props}>
      <span aria-hidden className="relative flex size-2">
        <span className="absolute inset-0 rounded-full bg-ring/60 motion-safe:animate-ping" />
        <span className="relative size-2 rounded-full bg-ring" />
      </span>
      {t("recordingNow")}
    </span>
  )
}
