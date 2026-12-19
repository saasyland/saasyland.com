import type { ComponentProps, JSX } from "react"

import { Link } from "fumadocs-core/framework"
import { TanstackProvider } from "fumadocs-core/framework/tanstack"

export const DocsFrameworkLink = (props: ComponentProps<typeof Link>): JSX.Element => (
  <TanstackProvider>
    <Link {...props} />
  </TanstackProvider>
)
