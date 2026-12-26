import type { ComponentProps, JSX } from "react"

import { Text } from "react-email"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { EmailLink } from "~/src/presentation/emails/_components/email-link"

interface EmailFallbackLinkProps extends ComponentProps<typeof Text> {
  readonly url: string
}

export const EmailFallbackLink = ({ children, className, url, ...props }: EmailFallbackLinkProps): JSX.Element => (
  <Text className={cn("mt-6 mb-0 text-sm text-neutral-500", className)} {...props}>
    {children}
    <br />
    <EmailLink className="break-all" href={url}>
      {url}
    </EmailLink>
  </Text>
)
