import type { JSX, PropsWithChildren, ReactNode } from "react"

interface AcceptInvitationHeadingProps {
  readonly description: ReactNode
}

export const AcceptInvitationHeading = ({
  children,
  description,
}: Readonly<PropsWithChildren<AcceptInvitationHeadingProps>>): JSX.Element => (
  <>
    <h1 className="text-headline-support text-balance text-foreground">{children}</h1>
    <p className="mt-3 text-body text-pretty text-muted-foreground">{description}</p>
  </>
)
