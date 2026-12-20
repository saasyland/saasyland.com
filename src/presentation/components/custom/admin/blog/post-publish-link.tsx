import type { ComponentProps, JSX } from "react"

import { ExternalLink } from "lucide-react"
import { Link } from "react-aria-components"

interface PostPublishLinkProps extends Readonly<Omit<ComponentProps<typeof Link>, "children">> {
  readonly children: string
}

export const PostPublishLink = ({ children, ...props }: PostPublishLinkProps): JSX.Element => (
  <Link
    className="inline-flex items-center gap-1 rounded-sm text-spec text-foreground underline-offset-4 outline-none hover:underline data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring data-focus-visible:outline-solid"
    rel="noreferrer"
    target="_blank"
    {...props}
  >
    {children}
    <ExternalLink aria-hidden className="size-3 text-muted-foreground" />
  </Link>
)
