import type { JSX } from "react"

import { Link } from "@tanstack/react-router"

import type { User } from "~/src/modules/user/user.types"
import { getUserInitials } from "~/src/modules/user/user.utils"

import { TEXT_LINK_CLASS } from "~/src/presentation/theme/typography"

import { cn } from "~/src/lib/cn"

export const UserCell = ({
  banned,
  email,
  id,
  image,
  name,
}: Readonly<Pick<User["select"], "banned" | "email" | "id" | "image" | "name">>): JSX.Element => (
  <div className="flex min-w-0 items-center gap-3">
    {image !== null && image !== "" && (
      <img
        alt={name}
        className={cn("size-8 shrink-0 rounded-full border border-border object-cover", { "opacity-50 grayscale": banned })}
        height={32}
        src={image}
        width={32}
      />
    )}
    {(image === null || image === "") && (
      <div
        className={cn("flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-label font-semibold", {
          "text-foreground": !banned,
          "text-muted-foreground": banned,
        })}
      >
        {getUserInitials(name)}
      </div>
    )}
    <div className="flex min-w-0 flex-col">
      <Link
        className={cn("truncate", TEXT_LINK_CLASS, { "text-muted-foreground line-through": banned })}
        params={{ userId: id }}
        to="/admin/users/$userId"
      >
        {name}
      </Link>
      <span className="truncate text-spec text-muted-foreground">{email}</span>
    </div>
  </div>
)
