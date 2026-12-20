import type { ComponentProps, JSX } from "react"

import { Play } from "lucide-react"
import { Button } from "react-aria-components"
import { useTranslations } from "use-intl/react"

export const CourseTourPlayButton = (props: Omit<ComponentProps<typeof Button>, "children" | "className">): JSX.Element => {
  const t = useTranslations("pages.landing.studio.masterclass.tour")

  return (
    <Button
      className="group absolute inset-0 z-2 flex cursor-pointer items-center justify-center data-focus-visible:outline-2 data-focus-visible:-outline-offset-2 data-focus-visible:outline-ring"
      {...props}
    >
      <span className="flex size-12 items-center justify-center rounded-full border border-ring/50 bg-background/72 shadow-[0_8px_24px_-8px_oklch(0_0_0/0.6)] backdrop-blur-sm transition-[scale,background-color] duration-300 ease-exp group-hover:scale-106 group-hover:bg-background/86 motion-reduce:transition-none md:size-16">
        <Play aria-hidden className="size-4 translate-x-0.5 fill-current text-ring md:size-5" strokeWidth={0} />
      </span>
      <span className="sr-only">{t("play")}</span>
    </Button>
  )
}
