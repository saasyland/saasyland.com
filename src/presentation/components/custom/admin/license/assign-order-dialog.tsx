import { type JSX, useId, useState } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { UserCheck } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { fieldErrorMessage, isFieldInvalid, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { LICENSE_QUERY_KEYS } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { assignUnlicensedOrderMutation } from "~/src/modules/license/use-cases/assign-unlicensed-order"
import { searchUsersQuery } from "~/src/modules/user/use-cases/search-users"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "~/src/presentation/components/shadcn/combobox"
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/src/presentation/components/shadcn/dialog"
import { DropdownMenuItem } from "~/src/presentation/components/shadcn/dropdown-menu"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "~/src/presentation/components/shadcn/field"

import { RowMenu } from "~/src/presentation/components/custom/data-grid/row-menu"
import { ValidationFieldError } from "~/src/presentation/components/custom/validation-field-error"

type UnlicensedOrder = License["unlicensedOrder"]

const NAMESPACE = "dashboard.license.unlicensedOrders.assign"

const accountSchema = licenseZodSchemas.assignUnlicensedOrder.shape.userId

const AssignOrderForm = ({ onAssigned, order }: { readonly onAssigned: () => void; readonly order: UnlicensedOrder }): JSX.Element => {
  const t = useTranslations(NAMESPACE)
  const id = useId()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const [text, setText] = useState("")

  const { data: accounts = [] } = useQuery(searchUsersQuery({ text }))

  const assign = useMutation({
    ...assignUnlicensedOrderMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async (result) => {
      if ("refused" in result) {
        toast.error(t(`refused.${result.refused}`))

        return
      }

      await queryClient.invalidateQueries({ queryKey: LICENSE_QUERY_KEYS.ALL })
      toast.success(t("success", result.account))
      onAssigned()
    },
  })

  const form = useForm({
    defaultValues: { userId: "" },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      assign.mutate({ orderId: order.id, userId: value.userId })
    },

    validators: {
      onChange: ({ value }) => ({ fields: { userId: accountSchema.safeParse(value.userId).error?.issues[0]?.message } }),
    },
  })

  return (
    <form
      className="flex flex-col gap-4"
      method="post"
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
    >
      <DialogHeader>
        <DialogTitle>{t("title")}</DialogTitle>
        <DialogDescription>{t("description", { order: order.id })}</DialogDescription>
      </DialogHeader>
      <FieldGroup>
        <form.Field name="userId">
          {(field) => (
            <Field data-invalid={isFieldInvalid(field)}>
              <Combobox
                allowsEmptyCollection
                className="flex flex-col gap-2"
                inputValue={text}
                items={accounts}
                menuTrigger="input"
                onBlur={field.handleBlur}
                onChange={(key) => {
                  field.handleChange(typeof key === "string" ? key : "")
                }}
                onInputChange={setText}
              >
                <FieldLabel>{t("account")}</FieldLabel>
                <ComboboxInput
                  aria-describedby={`${id}-hint ${id}-error`}
                  aria-invalid={isFieldInvalid(field)}
                  name={field.name}
                  placeholder={t("placeholder")}
                  showTrigger={false}
                />
                <FieldDescription id={`${id}-hint`}>{t("hint")}</FieldDescription>
                {isFieldInvalid(field) && (
                  <ValidationFieldError
                    id={`${id}-error`}
                    message={fieldErrorMessage(field.state.meta.errors)}
                    namespace={`${NAMESPACE}.validations`}
                  />
                )}
                <ComboboxContent>
                  <ComboboxList items={accounts} renderEmptyState={() => <ComboboxEmpty>{t("empty")}</ComboboxEmpty>}>
                    {(account) => (
                      <ComboboxItem id={account.id} textValue={account.title}>
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate">{account.title}</span>
                          <span className="truncate text-spec text-muted-foreground">{account.detail}</span>
                        </span>
                      </ComboboxItem>
                    )}
                  </ComboboxList>
                </ComboboxContent>
              </Combobox>
            </Field>
          )}
        </form.Field>
      </FieldGroup>
      <DialogFooter>
        <DialogClose>{t("cancel")}</DialogClose>
        <Button isPending={assign.isPending} type="submit">
          {t("confirm")}
        </Button>
      </DialogFooter>
    </form>
  )
}

export const UnlicensedOrderActions = ({ row }: { readonly row: UnlicensedOrder }): JSX.Element => {
  const t = useTranslations(NAMESPACE)
  const [isOpen, setIsOpen] = useState(false)

  return (
    <div className="flex justify-end">
      <RowMenu label={t("menu", { order: row.id })}>
        <DropdownMenuItem
          onAction={() => {
            setIsOpen(true)
          }}
          textValue={t("open")}
        >
          <UserCheck aria-hidden />
          {t("open")}
        </DropdownMenuItem>
      </RowMenu>
      <Dialog className="sm:max-w-lg" isOpen={isOpen} onOpenChange={setIsOpen}>
        <AssignOrderForm
          onAssigned={() => {
            setIsOpen(false)
          }}
          order={row}
        />
      </Dialog>
    </div>
  )
}
