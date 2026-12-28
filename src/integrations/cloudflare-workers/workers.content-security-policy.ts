import { SECURITY } from "~/src/modules/_core/constants/security"

import { randomHex } from "~/src/lib/crypto/hex"

export const documentPolicy = ({ frameSources, nonce }: { readonly frameSources: readonly string[]; readonly nonce: string }): string =>
  [
    `script-src 'nonce-${nonce}' ${SECURITY.CONTENT_SECURITY_POLICY.SCRIPT_FALLBACKS}`,
    `frame-src ${frameSources.join(" ")}`,
    SECURITY.CONTENT_SECURITY_POLICY.OBJECT_SRC,
    SECURITY.CONTENT_SECURITY_POLICY.BASE_URI,
    SECURITY.CONTENT_SECURITY_POLICY.FRAME_ANCESTORS,
  ].join("; ")

export const createNonce = (): string => randomHex(SECURITY.NONCE_LENGTH)
