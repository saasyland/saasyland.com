import type { JSX } from "react"

import { PlusCircle } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Dialog, DialogTrigger } from "~/src/presentation/components/shadcn/dialog"

import { NewPostForm } from "~/src/presentation/components/custom/admin/blog/new-post-form"

export const NewPostDialog = (): JSX.Element => {
  const t = useTranslations("pages.admin.blog.newPost")

  return (
    <DialogTrigger>
      <Button className="h-9 gap-2" size="sm">
        <PlusCircle aria-hidden className="size-4" />
        {t("open")}
      </Button>
      <Dialog>
        <NewPostForm />
      </Dialog>
    </DialogTrigger>
  )
}
