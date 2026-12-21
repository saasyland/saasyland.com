import { type JSX, useState } from "react"

import { FileUp } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Dialog, DialogTrigger } from "~/src/presentation/components/shadcn/dialog"

import { ImportCoursesForm } from "~/src/presentation/components/custom/admin/courses/import-courses-form"

export const ImportCoursesDialog = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses.transfer")
  const [isOpen, setIsOpen] = useState(false)

  return (
    <DialogTrigger isOpen={isOpen} onOpenChange={setIsOpen}>
      <Button className="h-9 gap-2" size="sm" variant="outline">
        <FileUp aria-hidden className="size-4" />
        {t("import")}
      </Button>
      <Dialog className="sm:max-w-xl">
        <ImportCoursesForm
          onImported={() => {
            setIsOpen(false)
          }}
        />
      </Dialog>
    </DialogTrigger>
  )
}
