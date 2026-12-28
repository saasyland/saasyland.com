import type { ComponentProps, JSX, ReactNode } from "react"

import { FileTrigger } from "react-aria-components"

import { isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import type { Form } from "~/src/integrations/tanstack-form/form.types"

import { chosenFile } from "~/src/lib/files/chosen-file"

import { Button } from "~/src/presentation/components/shadcn/button"

interface ChooseFileButtonProps extends Pick<Required<ComponentProps<typeof FileTrigger>>, "acceptedFileTypes"> {
  readonly field: Form["fieldErrors"]
  readonly fieldId: string
  readonly icon: ReactNode
  readonly label: string
  readonly onChoose: (file?: File) => void
}

export const ChooseFileButton = (props: ChooseFileButtonProps): JSX.Element => (
  <FileTrigger
    acceptedFileTypes={props.acceptedFileTypes}
    onSelect={(files) => {
      props.onChoose(chosenFile(files))
    }}
  >
    <Button aria-describedby={`${props.fieldId}-error`} aria-invalid={isFieldInvalid(props.field)} size="sm" variant="outline">
      {props.icon}
      {props.label}
    </Button>
  </FileTrigger>
)
