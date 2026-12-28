const CONTENT_SECURITY_POLICY = {
  BASE_URI: "base-uri 'none'",
  FRAME_ANCESTORS: "frame-ancestors 'none'",
  OBJECT_SRC: "object-src 'none'",
  SCRIPT_FALLBACKS: "'strict-dynamic' 'unsafe-inline' https:",
} as const

const HEADER = {
  CONTENT_SECURITY_POLICY: "Content-Security-Policy",
  CONTENT_TYPE_OPTIONS: "X-Content-Type-Options",
  CROSS_ORIGIN_OPENER_POLICY: "Cross-Origin-Opener-Policy",
  FRAME_OPTIONS: "X-Frame-Options",
  PERMISSIONS_POLICY: "Permissions-Policy",
  REFERRER_POLICY: "Referrer-Policy",
  STRICT_TRANSPORT_SECURITY: "Strict-Transport-Security",
} as const

export const SECURITY = {
  CONTENT_SECURITY_POLICY,
  HEADER,
  HEADERS: {
    [HEADER.CONTENT_SECURITY_POLICY]: `${CONTENT_SECURITY_POLICY.BASE_URI}; ${CONTENT_SECURITY_POLICY.FRAME_ANCESTORS}; ${CONTENT_SECURITY_POLICY.OBJECT_SRC}`,
    [HEADER.CROSS_ORIGIN_OPENER_POLICY]: "same-origin",
    [HEADER.PERMISSIONS_POLICY]: "camera=(), geolocation=(), microphone=()",
    [HEADER.REFERRER_POLICY]: "strict-origin-when-cross-origin",
    [HEADER.CONTENT_TYPE_OPTIONS]: "nosniff",
    [HEADER.FRAME_OPTIONS]: "DENY",
  },
  HTTPS_HEADERS: {
    [HEADER.STRICT_TRANSPORT_SECURITY]: "max-age=63072000; includeSubDomains; preload",
  },
  NONCE_LENGTH: 32,
  SELF_FRAMING: {
    FRAME_ANCESTORS: "frame-ancestors 'self'",
    FRAME_OPTIONS: "SAMEORIGIN",
  },
} as const
