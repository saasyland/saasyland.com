import { CONTENT_SECURITY_POLICY, NONCE_LENGTH } from "~/src/modules/_core/constants/api"

import { randomHex } from "~/src/lib/crypto/hex"

export const documentPolicy = ({ frameSources, nonce }: { readonly frameSources: readonly string[]; readonly nonce: string }): string =>
  [
    `script-src 'nonce-${nonce}' ${CONTENT_SECURITY_POLICY.SCRIPT_FALLBACKS}`,
    `frame-src ${frameSources.join(" ")}`,
    CONTENT_SECURITY_POLICY.OBJECT_SRC,
    CONTENT_SECURITY_POLICY.BASE_URI,
    CONTENT_SECURITY_POLICY.FRAME_ANCESTORS,
  ].join("; ")

export const createNonce = (): string => randomHex(NONCE_LENGTH)
