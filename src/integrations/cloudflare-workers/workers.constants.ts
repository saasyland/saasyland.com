import { ENVIRONMENT } from "../../modules/_core/constants/environment.ts"
import { LOCAL_SERVER } from "../../modules/_core/constants/local-server.ts"
import { APP_DOMAIN, APP_SLUG } from "../../presentation/branding/index.ts"
import { ROUTES } from "../../routes.ts"

const DATABASE_PREFIX = APP_DOMAIN.replaceAll(".", "_")

export const WORKERS = {
  AFFONSO_PROGRAM_ID: {
    [ENVIRONMENT.NAME.PRODUCTION]: "cmwjkg1uy001r4nu3mhn05m85",
    [ENVIRONMENT.NAME.TEST]: "e2e-affonso-program",
  },
  BINDING_TYPE: {
    D1: "d1",
    KV: "kv",
    R2: "r2",
    SECRET: "secret",
    TEXT: "text",
  },
  COMPATIBILITY_DATE: "2026-12-17",
  ENTRYPOINT: {
    SERVER: "./src/server.ts",
    TEST: "./src/lib/testing/worker.ts",
  },
  ESCAPED_DOT: String.raw`\.`,
  FILE_EXTENSION: /\.\w+$/u,
  HOST_LABEL_CHARACTERS: "[a-z0-9-]+",
  HOST_WILDCARD: "*",
  LOCALE_PREFIX: /^\/[a-z]{2}-[A-Z]{2}(?=\/|$)/u,
  LOCAL_STATE_ARGUMENTS: {
    [ENVIRONMENT.NAME.DEVELOPMENT]: ["--local"],
    [ENVIRONMENT.NAME.PREVIEW]: [],
    [ENVIRONMENT.NAME.PRODUCTION]: [],
    [ENVIRONMENT.NAME.TEST]: ["--local", "--persist-to", LOCAL_SERVER.STATE.TEST],
  },
  NAME: {
    [ENVIRONMENT.NAME.DEVELOPMENT]: `${APP_SLUG}-development`,
    [ENVIRONMENT.NAME.PREVIEW]: ENVIRONMENT.PREVIEW.WORKER,
    [ENVIRONMENT.NAME.PRODUCTION]: APP_SLUG,
    [ENVIRONMENT.NAME.TEST]: `${APP_SLUG}-test`,
  },
  NONCE_ATTRIBUTE: "nonce",
  RESOURCES: {
    [ENVIRONMENT.NAME.DEVELOPMENT]: {
      BUCKET: { BUNDLES: `${APP_SLUG}-bundles-local`, MEDIA: `${APP_SLUG}-local` },
      CACHE_ID: "c33cb78457df461da5a1694d0a2bbefb",
      DATABASE: { ID: "8440eb0a-4d68-4ec3-9774-94abae3fa4a5", NAME: `${DATABASE_PREFIX}_development` },
    },
    [ENVIRONMENT.NAME.PREVIEW]: {
      BUCKET: { BUNDLES: `${APP_SLUG}-bundles-preview`, MEDIA: `${APP_SLUG}-preview` },
      CACHE_ID: "7c72cac1ea774231bb6d945d32fbd00f",
      DATABASE: { ID: "1b7de265-e888-4fcf-8587-191850cd6438", NAME: `${DATABASE_PREFIX}_preview` },
    },
    [ENVIRONMENT.NAME.PRODUCTION]: {
      BUCKET: { BUNDLES: `${APP_SLUG}-bundles`, MEDIA: APP_SLUG },
      CACHE_ID: "f4722faebd594c06864cb1421b627431",
      DATABASE: { ID: "1925697b-20a5-4f47-b62b-cf98f332a9e2", NAME: `${DATABASE_PREFIX}_production` },
    },
    [ENVIRONMENT.NAME.TEST]: {
      BUCKET: { BUNDLES: `${APP_SLUG}-bundles-test`, MEDIA: `${APP_SLUG}-test` },
      CACHE_ID: "613f7066cba24ef7b8edcdf33514a054",
      DATABASE: { ID: "8733d6d3-2975-4160-b513-e8dd0c842475", NAME: `${DATABASE_PREFIX}_test` },
    },
  },
  SELF_FRAMED_ROUTES: [ROUTES.PREVIEW.BASE],
  SERVER_ENTRY_FILE: /[\\/]src[\\/]server\.ts$/u,
  SERVER_FUNCTION_HANDLER: "serverFn",
  STALE_DOCUMENT_HEADERS: ["Content-Length", "ETag", "Last-Modified"],
  TRACES_SAMPLING_RATE: 0.1,
} as const
