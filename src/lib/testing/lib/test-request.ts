import { TESTING } from "~/src/modules/_core/constants/testing"

export const createCookieHeader = ({ name, value }: { readonly name: string; readonly value: string }): string => `${name}=${value}`

export const createTestRequestUrl = (pathname: string): string => new URL(pathname, TESTING.APP_URL).toString()
