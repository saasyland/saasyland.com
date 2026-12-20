import type { ComponentProps, JSX } from "react"

import { X } from "lucide-react"

import { Button } from "~/src/presentation/components/shadcn/button"

export const RemoveItemButton = (props: Readonly<Omit<ComponentProps<typeof Button>, "children">>): JSX.Element => (
  <Button className="size-8 shrink-0 text-muted-foreground" size="icon" variant="ghost" {...props}>
    <X aria-hidden className="size-4" />
  </Button>
)
