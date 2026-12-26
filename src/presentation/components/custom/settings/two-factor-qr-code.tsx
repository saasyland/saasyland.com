import { type ComponentProps, type JSX, useMemo } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { qrCodePath } from "~/src/lib/account/qr-code"

interface TwoFactorQrCodeProps extends Omit<ComponentProps<"svg">, "children" | "viewBox"> {
  readonly value: string
}

export const TwoFactorQrCode = ({ "aria-label": label, className, value, ...props }: TwoFactorQrCodeProps): JSX.Element => {
  const { path, size } = useMemo(() => qrCodePath(value), [value])

  return (
    <svg
      aria-label={label}
      className={cn("size-44 rounded-md bg-white p-3 text-black", className)}
      role="img"
      viewBox={`0 0 ${size} ${size}`}
      {...props}
    >
      <path d={path} fill="currentColor" shapeRendering="crispEdges" />
    </svg>
  )
}
