import type { JSX } from "react"

import { Button } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { useBlogView } from "~/src/hooks/use-blog-view"

import { omit } from "~/src/lib/collections/omit"

import { ctaVariants } from "~/src/presentation/components/custom/navigation/cta-link"

export const PostArchiveEmpty = (): JSX.Element => {
  const t = useTranslations("pages.blog.archive")

  const { filters, show } = useBlogView()

  return (
    <div className="mt-10 flex flex-col items-start gap-5 border-y border-border py-12">
      <p className="max-w-[52ch] text-body text-pretty text-muted-foreground">{t("empty")}</p>
      <Button
        className={cn(ctaVariants({ variant: "secondary" }), "cursor-pointer")}
        onPress={() => {
          show(omit({ keys: ["q", "tag"], object: filters }))
        }}
      >
        {t("showAll")}
      </Button>
    </div>
  )
}
