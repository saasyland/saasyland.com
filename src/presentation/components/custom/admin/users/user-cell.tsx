import type { JSX } from "react"

import { Link } from "@tanstack/react-router"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import type { User } from "~/src/modules/user/user.types"
import { getUserInitials } from "~/src/modules/user/user.utils"

import { Avatar, AvatarFallback, AvatarImage } from "~/src/presentation/components/shadcn/avatar"

import { TEXT_LINK_CLASS } from "~/src/presentation/styles/classes/links"

import { ROUTES } from "~/src/routes"

export const UserCell = ({
  banned,
  email,
  id,
  image,
  name,
}: Readonly<Pick<User["select"], "banned" | "email" | "id" | "image" | "name">>): JSX.Element => (
  <div className="flex min-w-0 items-center gap-3">
    <Avatar>
      {image && <AvatarImage alt={name} className={cn({ "opacity-50 grayscale": banned })} src={image} />}
      <AvatarFallback className={cn("text-label font-semibold", { "text-foreground": !banned })}>{getUserInitials(name)}</AvatarFallback>
    </Avatar>
    <div className="flex min-w-0 flex-col">
      <Link
        className={cn("truncate", TEXT_LINK_CLASS, { "text-muted-foreground line-through": banned })}
        params={{ userId: id }}
        to={ROUTES.ADMIN.USERS.USER}
      >
        {name}
      </Link>
      <span className="truncate text-spec text-muted-foreground">{email}</span>
    </div>
  </div>
)
