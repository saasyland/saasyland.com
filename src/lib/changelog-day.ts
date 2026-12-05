import { ROUTES } from "../routes.ts"

export const changelogDayPath = (date: string): string => `${ROUTES.DOCS.PROJECT.CHANGELOG}/${date}`
