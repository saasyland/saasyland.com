import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"

export const isReferral = ({ search }: { readonly search: object }): boolean =>
  AFFONSO.REFERRAL_PARAMS.some((param) => Object.hasOwn(search, param))
