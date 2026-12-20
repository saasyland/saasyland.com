import type { JSX } from "react"

import { useSelector } from "@tanstack/react-form"
import { Send } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { PostEditorForm } from "~/src/hooks/use-post-editor-form"
import { usePublishPost } from "~/src/hooks/use-publish-post"

import { Button } from "~/src/presentation/components/shadcn/button"

interface PostPublishButtonProps extends Readonly<Pick<PostEditorForm, "form">> {
  readonly head: string
}

export const PostPublishButton = ({ form, head }: PostPublishButtonProps): JSX.Element => {
  const t = useTranslations("pages.admin.blog.editor")
  const isDirty = useSelector(form.store, (state) => state.isDirty)

  const { isPending, publish } = usePublishPost()

  return (
    <Button
      className="h-9 gap-2"
      isDisabled={isDirty || head === ""}
      isPending={isPending}
      onPress={() => {
        publish(head)
      }}
      size="sm"
    >
      <Send aria-hidden className="size-4" />
      {t("publish")}
    </Button>
  )
}
