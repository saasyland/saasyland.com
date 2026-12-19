import { type Permission, hasPermission } from "~/src/integrations/better-auth/auth.access"

import type { getCurrentSession } from "~/src/modules/session/use-cases/get-current-session"

type SessionUser = NonNullable<Awaited<ReturnType<typeof getCurrentSession>>>["user"]

interface PermittedOptions<Item> {
  readonly items: readonly Item[]
  readonly role: SessionUser["role"]
}

export const permitted = <Item extends { readonly permission: Permission }>({ items, role }: PermittedOptions<Item>): readonly Item[] =>
  items.filter(({ permission }) => hasPermission({ permission, role }))
