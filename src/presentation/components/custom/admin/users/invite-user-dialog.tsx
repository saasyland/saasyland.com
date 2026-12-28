import type { JSX } from "react"

import { Send } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Dialog, DialogTrigger } from "~/src/presentation/components/shadcn/dialog"

import { InviteUserForm } from "~/src/presentation/components/custom/admin/users/invite-user-form"

export const InviteUserDialog = (): JSX.Element => {
  const t = useTranslations("pages.admin.users")

  return (
    <DialogTrigger>
      <Button className="h-10 gap-2 whitespace-nowrap" size="sm" variant="outline">
        <Send aria-hidden className="size-4" />
        {t("invitations.invite")}
      </Button>
      <Dialog>
        <InviteUserForm />
      </Dialog>
    </DialogTrigger>
  )
}
