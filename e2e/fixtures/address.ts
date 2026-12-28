import { HTTP } from "~/src/modules/_core/constants/http"

const DOCUMENTATION_PREFIX = "2001:db8"

const SUBNET_GROUPS = 2

export const ownAddress = (): string => {
  const subnet = Array.from(crypto.getRandomValues(new Uint16Array(SUBNET_GROUPS)), (group) => group.toString(16)).join(":")

  return `${DOCUMENTATION_PREFIX}:${subnet}::`
}

export const clientHeaders = (): Record<string, string> => ({ [HTTP.HEADER.IP_ADDRESS]: ownAddress() })
