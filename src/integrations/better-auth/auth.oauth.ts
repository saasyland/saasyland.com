import { ROUTES } from "~/src/routes"

export const oauthCallbackPath = (provider: string): string => `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.CALLBACK}/${provider}`
