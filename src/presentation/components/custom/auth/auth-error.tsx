import type { JSX } from "react"

import { CircleAlert } from "lucide-react"

import { Alert, AlertTitle } from "~/src/presentation/components/shadcn/alert"

export const AuthError = ({ message }: { readonly message: string }): JSX.Element => (
  <Alert variant="destructive">
    <CircleAlert aria-hidden />
    <AlertTitle className="text-body-sm font-normal text-pretty">{message}</AlertTitle>
  </Alert>
)
