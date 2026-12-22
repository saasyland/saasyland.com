import type { JSX } from "react"

import { Laptop, Smartphone } from "lucide-react"

import type { Session } from "~/src/modules/session/session.types"
import { sessionDevice } from "~/src/modules/session/session.utils"

interface SessionDeviceIconProps {
  readonly session: Pick<Session["select"], "userAgent">
}

export const SessionDeviceIcon = ({ session }: SessionDeviceIconProps): JSX.Element => {
  const Icon = sessionDevice(session).isMobile ? Smartphone : Laptop

  return (
    <div className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-secondary text-muted-foreground">
      <Icon aria-hidden className="size-4" />
    </div>
  )
}
