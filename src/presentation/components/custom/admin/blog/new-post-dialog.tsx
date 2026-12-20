import { type JSX, useState } from "react"

import { useForm } from "@tanstack/react-form"
import { useRouter } from "@tanstack/react-router"
import { PlusCircle } from "lucide-react"
import { useTranslations } from "use-intl/react"
import * as zod from "zod"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { slugField } from "~/src/modules/_core/utils/zod-fields"

import { Button } from "~/src/presentation/components/shadcn/button"
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/src/presentation/components/shadcn/dialog"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"

import { PostFieldError } from "~/src/presentation/components/custom/admin/blog/post-field-error"
import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"

const newPostSchema = zod.object({ slug: slugField })

export const NewPostDialog = (): JSX.Element => {
  const t = useTranslations("pages.admin.blog.newPost")
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)

  const form = useForm({
    defaultValues: { slug: "" },
    listeners: { onBlur: validateOnBlur },

    onSubmit: async ({ value }) => {
      await router.navigate({ params: { slug: value.slug }, to: "/admin/blog/$slug" })
    },

    validators: { onChange: newPostSchema },
  })

  return (
    <DialogTrigger isOpen={isOpen} onOpenChange={setIsOpen}>
      <Button className="h-9 gap-2" size="sm">
        <PlusCircle aria-hidden className="size-4" />
        {t("open")}
      </Button>
      <Dialog>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <form
          method="post"
          noValidate
          onSubmit={(event) => {
            void submitForm({ event, form })
          }}
        >
          <FieldGroup>
            <form.Field name="slug">
              {(field) => (
                <LocalizedTextField className="font-mono" field={field} id="new-post-slug" label={t("slug")}>
                  <PostFieldError field={field} id="new-post-slug-error" />
                </LocalizedTextField>
              )}
            </form.Field>
            <DialogFooter>
              <Button
                onPress={() => {
                  setIsOpen(false)
                }}
                type="button"
                variant="outline"
              >
                {t("cancel")}
              </Button>
              <Button type="submit">{t("create")}</Button>
            </DialogFooter>
          </FieldGroup>
        </form>
      </Dialog>
    </DialogTrigger>
  )
}
