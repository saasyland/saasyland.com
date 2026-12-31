import { API_FAILURE, apiZodSchemas } from "@saasyland/stack/api"
import * as zod from "zod"

import { POLAR_SERVER } from "~/src/integrations/polar/polar.boot"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { CLI } from "~/src/modules/_core/constants/cli"
import { COURSE } from "~/src/modules/course/course.constants"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { LICENSE } from "~/src/modules/license/license.constants"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"

import { TEST_BILLING_PRODUCTS, TEST_INVOICE, TEST_INVOICES } from "~/e2e/data/billing"
import { BUILT_COURSE_SLUG_PREFIX } from "~/e2e/data/courses"

const TEST_EMAIL_DOMAIN = "@example.test"

const authEnvironment = zod.object({ AUTH_SECRET: zod.string() })

const generatedId = zod.uuid().default(() => crypto.randomUUID())

const builtLesson = zod.object({
  id: generatedId,
  materials: zod.array(zod.string()).default([]),
  slug: zod.string(),
  status: zod.enum(LESSON.STATUSES).default(LESSON.STATUS.PUBLISHED),
  title: zod.string(),
})

const builtChapter = zod.object({ id: generatedId, lessons: zod.array(builtLesson), title: zod.string() })

const builtCourse = zod.object({
  chapters: zod.array(builtChapter),
  id: generatedId,
  slug: zod.string().startsWith(BUILT_COURSE_SLUG_PREFIX),
  status: zod.enum(COURSE.STATUSES).default(COURSE.STATUS.PUBLISHED),
  title: zod.string(),
})

const callbackAddress = ({ origin, path }: { readonly origin: string; readonly path: string }) =>
  zod
    .url()
    .transform((value) => new URL(value))
    .refine((address) => address.origin === origin && address.pathname === path)

const checkoutDiscount = zod.object({ code: zod.string().min(1), secret: zod.string().min(1) })

const guestPurchase = zod.object({ email: zod.email(), name: zod.string().min(1), tier: zod.enum(LICENSE.TIERS) })

const licenseKey = zod.object({ key: zod.string().min(1) })

const placedOrder = zod.object({ order: zod.string().min(1) })

const orderDispute = placedOrder.extend({ status: zod.enum(POLAR.DISPUTE.STATUSES) })

const orderRefund = zod.object({ amount: zod.coerce.number().int().positive().optional(), order: zod.string().min(1) })

const purchaseCustomer = zod.object({ customer: zod.string().min(1) })

const testEmail = zod.email().endsWith(TEST_EMAIL_DOMAIN)

const testPolar = zod.object({
  POLAR_ORGANIZATION_ID: zod.string(),
  POLAR_PRODUCT_ID_AGENCY: zod.string(),
  POLAR_PRODUCT_ID_COMPLETE: zod.string(),
  POLAR_PRODUCT_ID_CORE: zod.string(),
  POLAR_SERVER: zod.enum(POLAR_SERVER),
  POLAR_WEBHOOK_SECRET: zod.string(),
})

const testPurchase = zod.object({
  customer: zod.string().min(1),
  invoice: zod.enum(TEST_INVOICES).default(TEST_INVOICE.ISSUED),
  product: zod.enum(Object.values(TEST_BILLING_PRODUCTS).map(({ id }) => id)),
})

const tierPurchase = zod.object({ customer: zod.string().min(1), tier: zod.enum(LICENSE.TIERS) })

const unexpectedResponse = zod.object({ code: zod.literal(API_FAILURE.UNEXPECTED_RESPONSE), status: zod.int() })

const cliOutput = zod.discriminatedUnion("status", [
  zod.object({
    activationId: apiZodSchemas.activationId,
    license: apiZodSchemas.license.optional(),
    machines: zod.array(apiZodSchemas.machine).optional(),
    result: zod.enum(CLI.RESULT).exclude(["PLANNED"]),
    status: zod.literal(CLI.STATUS.SUCCESS),
  }),
  zod.object({
    api: apiZodSchemas.error.or(unexpectedResponse).optional(),
    reason: zod.string(),
    status: zod.literal(CLI.STATUS.ERROR),
  }),
])

const credentials = apiZodSchemas.credentials.extend({ activationId: apiZodSchemas.activationId })

const deactivated = zod.object({
  result: zod.literal(CLI.RESULT.DEACTIVATED),
  status: zod.literal(CLI.STATUS.SUCCESS),
})

const licenseKeyGrant = zod.object({ license_key_id: zod.string() })

const plannedFile = zod.object({ path: zod.string() })

const planned = zod.object({
  files: zod.array(plannedFile).min(1),
  result: zod.literal(CLI.RESULT.PLANNED),
  status: zod.literal(CLI.STATUS.SUCCESS),
  version: zod.string().min(1),
})

const settingValue = zod.string().trim().nonempty()

const settings = zod.object({
  POLAR_ACCESS_TOKEN: settingValue,
  POLAR_PRODUCT_ID_AGENCY: settingValue,
  POLAR_PRODUCT_ID_COMPLETE: settingValue,
  POLAR_PRODUCT_ID_CORE: settingValue,
  POLAR_SERVER: zod.literal(POLAR_SERVER.SANDBOX),
  RESEND_API_KEY: settingValue,
})

const address = zod.url()

const signedWebhook = zod.object({ body: zod.string(), headers: zod.record(zod.string(), zod.string()) })

const billingPurchase = zod.object({
  invoiceNumber: zod.string(),
  orderCreated: signedWebhook,
  orderId: zod.string(),
  orderUpdated: signedWebhook,
  subscriptionsCreated: zod.array(signedWebhook),
  subscriptionsUpdated: zod.array(signedWebhook),
})

const blogMessages = zod.object({ tags: zod.record(zod.string(), zod.string()) })

const blogPost = zod.object({ date: zod.coerce.date(), published: zod.boolean().default(true) })

const breadcrumbItem = zod.object({ item: zod.string(), name: zod.string() })

const breadcrumb = zod.object({
  "@type": zod.literal("BreadcrumbList"),
  itemListElement: zod.array(breadcrumbItem),
})

const checkout = zod.object({
  allow_discount_codes: zod.boolean(),
  custom_field_data: zod.record(zod.string(), zod.json()),
  customer_email: zod.email(),
  discount_id: zod.string().nullable(),
  embed_origin: zod.string().nullable(),
  external_customer_id: zod.string(),
  id: zod.string(),
  locale: zod.string(),
  metadata: zod.record(zod.string(), zod.json()),
  product_id: zod.string(),
  return_url: zod.string(),
  total_amount: zod.int(),
})

const checkoutTerms = zod.object({
  allow_discount_codes: zod.boolean(),
  embed_origin: zod.string(),
  success_url: zod.string(),
  total_amount: zod.number(),
})

const checkouts = zod.array(checkout)

const closedDispute = zod.object({ disputeUpdated: signedWebhook, grantRevoked: signedWebhook })

const collectionPage = zod.object({ "@type": zod.literal("CollectionPage"), mainEntity: zod.object({ "@id": zod.string() }) })

const consultingCopy = zod.object({ consulting: zod.object({ period: zod.string() }) })

const contentFile = zod.object({ locale: zod.enum(I18N.SUPPORTED_LOCALES), slug: zod.string() })

const contentFrontmatter = zod.object({
  description: zod.string().optional(),
  image: zod.string().optional(),
  imageAlt: zod.string().optional(),
  metaDescription: zod.string().optional(),
  published: zod.boolean().optional(),
  tags: zod.array(zod.string()).optional(),
})

const contentNavigationMessages = zod.object({ header: zod.object({ docs: zod.string() }) })

const listedCourse = zod.object({ url: zod.string() })

const courseList = zod.object({
  "@id": zod.string(),
  "@type": zod.literal("ItemList"),
  itemListElement: zod.array(listedCourse),
})

const courseOffer = zod.object({ category: zod.string(), price: zod.number() })

const courseNode = zod.object({
  "@type": zod.literal("Course"),
  inLanguage: zod.string(),
  name: zod.string(),
  offers: zod.array(courseOffer).nonempty(),
  provider: zod.object({ "@type": zod.literal("Organization") }),
  url: zod.string(),
})

const createDialog = zod.object({ title: zod.string() })

const currentSession = zod.object({ user: zod.object({ email: zod.email() }) }).nullable()

const customer = zod.object({ email: zod.email() })

const datedCount = zod.object({ dated: zod.number() })

const deletionMessages = zod.object({ delete: zod.object({ admin: zod.string(), start: zod.string(), title: zod.string() }) })

const dropped = zod.object({ dropped: zod.number() })

const encodedVideos = zod.object({ encoded: zod.array(zod.string()) })

const faqEntry = zod.object({ answer: zod.string(), question: zod.string() })

const featureAnswers = zod.record(zod.string(), zod.object({ answer: zod.string().optional() }))

const featureFaq = zod.object({ items: featureAnswers })

const flag = zod.stringbool().default(false)

const fumadocsMessages = zod.object({ sidebar: zod.object({ close: zod.string(), collapse: zod.string(), open: zod.string() }) })

const headerFrame = zod.object({
  docs: zod.boolean(),
  header: zod.array(zod.number()),
  navigation: zod.array(zod.number()),
  path: zod.string(),
})

const headerFrames = zod.array(headerFrame)

const landingAnswers = zod.record(zod.string(), zod.object({ answer: zod.string() }))

const landingCopy = zod.object({ faq: zod.object({ items: landingAnswers }) })

const layoutShift = zod.object({ down: zod.number(), element: zod.string(), right: zod.number(), time: zod.number() })

const layoutShifts = zod.array(layoutShift)

const listening = zod.object({ port: zod.number() })

const manifestIcon = zod.object({ sizes: zod.string(), src: zod.string(), type: zod.string() })

const manifest = zod.object({ icons: zod.array(manifestIcon).nonempty() })

const orderReference = zod.object({ reference: zod.string() })

const originForm = zod.string().regex(/^\/(?!\/)/u)

const payment = zod.object({
  grantCreated: signedWebhook,
  key: zod.string(),
  orderId: zod.string(),
  orderPaid: signedWebhook,
})

const postDates = zod.object({ date: zod.string(), published: zod.boolean().default(true), updated: zod.string().optional() })

const postFaq = zod.object({ faq: zod.array(faqEntry) })

const pricedProduct = zod.object({
  "@type": zod.literal("Product"),
  offers: zod.object({ price: zod.number(), priceCurrency: zod.string() }),
})

const tierCopy = zod.object({ period: zod.string() })

const pricingCopy = zod.object({
  regional: zod.object({ label: zod.string(), offer: zod.string() }),
  tiers: zod.record(zod.enum(LICENSE.TIERS), tierCopy),
})

const returnPolicyReference = zod.strictObject({ "@id": zod.string() })

const productOffer = zod.object({
  "@type": zod.literal("Product"),
  offers: zod.object({ hasMerchantReturnPolicy: returnPolicyReference }),
})

const pullRequest = zod.object({ number: zod.number(), title: zod.string() })

const record = zod.record(zod.string(), zod.json())

const refundedPurchase = payment.extend({ orderRefunded: signedWebhook })

const repository = zod.object({
  files: zod.record(zod.string(), zod.string()),
  pullRequests: zod.array(pullRequest),
})

const returnPolicyOwner = zod.object({
  "@type": zod.literal("Organization"),
  hasMerchantReturnPolicy: zod.object({ "@id": zod.string(), "@type": zod.literal("MerchantReturnPolicy") }),
})

const sentEmail = zod.object({
  from: zod.string(),
  headers: zod.record(zod.string(), zod.string()),
  html: zod.string(),
  id: zod.string(),
  idempotencyKey: zod.string(),
  replyTo: zod.array(zod.string()),
  subject: zod.string(),
  to: zod.array(zod.string()),
})

const sentEmails = zod.array(sentEmail)

const thrownError = zod.object({ message: zod.object({ s: zod.string() }) })

const thrown = zod.tuple([zod.object({ s: thrownError })])

const serverError = zod.object({ p: zod.object({ v: thrown }) }).transform(
  ({
    p: {
      v: [error],
    },
  }) => error.s.message.s,
)

const serverFunction = zod.object({ file: zod.string(), id: zod.string(), name: zod.string() })

const signedPaths = zod.object({ download: zod.string(), playlist: zod.string() })

const signedPathsResponse = zod.object({ current: signedPaths, expired: signedPaths })

const signedUp = zod.object({ user: zod.object({ id: zod.string() }) })

const siteNavigationMessages = zod.object({ getStarted: zod.string(), skipToContent: zod.string() })

const soldProduct = zod.object({ product: zod.string() })

const sonnerMessages = zod.object({ label: zod.string() })

const structuredDataGraph = zod.object({ "@graph": zod.array(record) })

const subject = zod.object({ subject: zod.string() })

const subscriber = zod.object({
  locale: zod.enum(I18N.SUPPORTED_LOCALES),
  source: zod.enum(NEWSLETTER_SUBSCRIBER.SOURCES),
  status: zod.enum(NEWSLETTER_SUBSCRIBER.STATUSES),
  unsubscribeToken: zod.string().length(64),
  unsubscribedAt: zod.number().nullable(),
})

const subscriberStatus = zod.object({ status: zod.enum(NEWSLETTER_SUBSCRIBER.STATUSES), unsubscribeToken: zod.string() })

const techArticle = zod.object({
  "@type": zod.literal("TechArticle"),
  dateModified: zod.string(),
  headline: zod.string(),
  inLanguage: zod.string(),
  url: zod.string(),
})

const testVariables = zod.object({ AFFONSO_PROGRAM_ID: zod.string() })

const title = zod.object({ title: zod.string() })

const turnedOn = zod.object({ enabled: zod.literal(1) })

const usersMessages = zod.object({ actions: zod.object({ addUser: zod.string(), createDialog }) })

const webPage = zod.object({ "@type": zod.literal("WebPage"), url: zod.string() })

const text = zod.string()

const texts = zod.array(text)

export const e2eZodSchemas = {
  address,
  authEnvironment,
  billingPurchase,
  blogMessages,
  blogPost,
  breadcrumb,
  builtCourse,
  builtLesson,
  callbackAddress,
  checkoutDiscount,
  checkoutTerms,
  checkouts,
  cliOutput,
  closedDispute,
  collectionPage,
  consultingCopy,
  contentFile,
  contentFrontmatter,
  contentNavigationMessages,
  courseList,
  courseNode,
  credentials,
  currentSession,
  customer,
  datedCount,
  deactivated,
  deletionMessages,
  dropped,
  encodedVideos,
  featureFaq,
  flag,
  fumadocsMessages,
  guestPurchase,
  headerFrame,
  headerFrames,
  landingCopy,
  layoutShifts,
  licenseKey,
  licenseKeyGrant,
  listening,
  manifest,
  orderDispute,
  orderReference,
  orderRefund,
  originForm,
  payment,
  placedOrder,
  planned,
  postDates,
  postFaq,
  pricedProduct,
  pricingCopy,
  productOffer,
  purchaseCustomer,
  record,
  refundedPurchase,
  repository,
  returnPolicyOwner,
  sentEmails,
  serverError,
  serverFunction,
  settings,
  signedPathsResponse,
  signedUp,
  signedWebhook,
  siteNavigationMessages,
  soldProduct,
  sonnerMessages,
  structuredDataGraph,
  subject,
  subscriber,
  subscriberStatus,
  techArticle,
  testEmail,
  testPolar,
  testPurchase,
  testVariables,
  text,
  texts,
  tierPurchase,
  title,
  turnedOn,
  usersMessages,
  webPage,
}
