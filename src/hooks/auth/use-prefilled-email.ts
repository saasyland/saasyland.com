import { useSearch } from "@tanstack/react-router"

export const usePrefilledEmail = (): string => useSearch({ select: ({ email = "" }) => email, strict: false })
