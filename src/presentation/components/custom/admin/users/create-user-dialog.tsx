import type { JSX } from "react"

import { UserPlus } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Dialog, DialogTrigger } from "~/src/presentation/components/shadcn/dialog"

import { CreateUserForm } from "~/src/presentation/components/custom/admin/users/create-user-form"

export const CreateUserDialog = (): JSX.Element => {
  const t = useTranslations("pages.admin.users")

  return (
    <DialogTrigger>
      <Button className="h-10 gap-2 whitespace-nowrap" size="sm">
        <UserPlus aria-hidden className="size-4" />
        {t("actions.addUser")}
      </Button>
      <Dialog>
        <CreateUserForm />
      </Dialog>
    </DialogTrigger>
  )
}
