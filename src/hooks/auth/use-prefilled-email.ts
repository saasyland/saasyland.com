import { useSearch } from "@tanstack/react-router"

import type { User } from "~/src/modules/user/user.types"

export const usePrefilledEmail = (): User["select"]["email"] => useSearch({ select: ({ email = "" }) => email, strict: false })
