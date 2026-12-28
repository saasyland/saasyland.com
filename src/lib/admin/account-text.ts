import type { User } from "~/src/modules/user/user.types"

export const accountText = ({ email, name }: Pick<User["select"], "email" | "name">): string => `${name} <${email}>`
