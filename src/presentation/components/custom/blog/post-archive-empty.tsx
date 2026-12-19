import type { JSX } from "react"

import { Button } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { useBlogView } from "~/src/hooks/use-blog-view"

import { cn } from "~/src/lib/cn"

import { ctaVariants } from "~/src/presentation/components/custom/cta-link"

export const PostArchiveEmpty = (): JSX.Element => {
  const t = useTranslations("pages.blog.archive")

  const { update } = useBlogView()

  return (
    <div className="mt-10 flex flex-col items-start gap-5 border-y border-border py-12">
      <p className="max-w-[52ch] text-body text-pretty text-muted-foreground">{t("empty")}</p>
      <Button
        className={cn(ctaVariants({ variant: "secondary" }), "cursor-pointer")}
        onPress={() => {
          update({ q: undefined, tag: undefined })
        }}
      >
        {t("showAll")}
      </Button>
    </div>
  )
}
