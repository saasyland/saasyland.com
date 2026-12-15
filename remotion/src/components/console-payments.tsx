import { useFormatter, useTranslations } from "use-intl/react"

import { THEME } from "../theme"
import {
  Badge,
  Card,
  Cells,
  Checkbox,
  DAY,
  DataGrid,
  GRID,
  HOUR,
  HeaderCell,
  PAGE_SIZE,
  PageTitle,
  SearchField,
  TEXT,
  TODAY,
  TwoLines,
} from "./console"

export const CUSTOMERS_TAB = "payments.userTabs.customers"

const REVENUE = [
  0.34, 0.41, 0.38, 0.47, 0.44, 0.52, 0.49, 0.58, 0.55, 0.63, 0.6, 0.71, 0.66, 0.74, 0.7, 0.82, 0.76, 0.85, 0.8, 0.88, 0.84, 0.93, 0.89, 1,
] as const

const RANGE_DAYS = [7, 30, 90] as const
const SHOWN_RANGE = RANGE_DAYS[1]

const SUMMARY = ["net", "orders", "refunded"] as const

const FIGURES = { net: 48_920, orders: 132, refunded: 1247 } as const

const ORDER_STATUS = { PAID: "paid", PARTLY: "partially_refunded", REFUNDED: "refunded" } as const

const ORDERS = [
  { amount: 249, days: 0, email: "maya.chen@example.com", id: "a3f1c2d4", name: "Maya Chen", status: ORDER_STATUS.PAID, tier: "core" },
  {
    amount: 449,
    days: 0,
    email: "lucas.martin@example.com",
    id: "9b72e1f0",
    name: "Lucas Martin",
    status: ORDER_STATUS.PAID,
    tier: "complete",
  },
  {
    amount: 1499,
    days: 1,
    email: "aisha.okafor@example.com",
    id: "4c8d0a6e",
    name: "Aisha Okafor",
    status: ORDER_STATUS.PAID,
    tier: "agency",
  },
  {
    amount: 249,
    days: 2,
    email: "kenji.sato@example.com",
    id: "e15b7c93",
    name: "Kenji Sato",
    status: ORDER_STATUS.REFUNDED,
    tier: "core",
  },
  {
    amount: 449,
    days: 3,
    email: "sofia.rossi@example.com",
    id: "70d2f8a1",
    name: "Sofia Rossi",
    status: ORDER_STATUS.PAID,
    tier: "complete",
  },
  { amount: 449, days: 5, email: "wei.chen@example.com", id: "c6a94e27", name: "Wei Chen", status: ORDER_STATUS.PARTLY, tier: "complete" },
  { amount: 249, days: 6, email: "zofia.nowak@example.com", id: "2e5f1b8c", name: "Zofia Nowak", status: ORDER_STATUS.PAID, tier: "core" },
] as const

const ORDERS_TOTAL = 486

const ORDER_BADGES = { [ORDER_STATUS.PAID]: "accent", [ORDER_STATUS.PARTLY]: "warning", [ORDER_STATUS.REFUNDED]: "destructive" } as const

export function RevenueCard() {
  const format = useFormatter()
  const picker = useTranslations("components.custom.range-picker")
  const revenue = useTranslations("dashboard.payments.revenue")
  const money = (value: number) => format.number(value, { currency: "USD", style: "currency" })
  const figures = { net: money(FIGURES.net), orders: format.number(FIGURES.orders), refunded: money(FIGURES.refunded) }

  return (
    <Card style={{ display: "flex", flexDirection: "column", gap: 20, padding: 20 }}>
      <div style={{ alignItems: "flex-start", display: "flex", gap: 16, justifyContent: "space-between" }}>
        <div style={{ maxWidth: 672 }}>
          <div style={{ ...TEXT.title, color: THEME.foreground }}>{revenue("title")}</div>
          <div style={{ ...TEXT.bodySm, color: THEME.mutedForeground, marginTop: 4 }}>{revenue("description")}</div>
        </div>
        <div style={{ border: `1px solid ${THEME.border}`, borderRadius: 6, display: "flex", flexShrink: 0, overflow: "hidden" }}>
          {RANGE_DAYS.map((range, index) => (
            <span
              key={range}
              style={{
                ...TEXT.bodySm,
                alignItems: "center",
                backgroundColor: range === SHOWN_RANGE ? THEME.muted : "transparent",
                borderLeft: index === 0 ? "none" : `1px solid ${THEME.border}`,
                color: range === SHOWN_RANGE ? THEME.foreground : THEME.mutedForeground,
                display: "flex",
                fontWeight: 500,
                height: 28,
                padding: "0 10px",
                whiteSpace: "nowrap",
              }}
            >
              {picker("span.day", { count: range })}
            </span>
          ))}
        </div>
      </div>
      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(3, 1fr)" }}>
        {SUMMARY.map((figure) => (
          <div key={figure}>
            <div style={{ ...TEXT.label, color: THEME.mutedForeground, textTransform: "uppercase" }}>{revenue(figure)}</div>
            <div style={{ ...TEXT.support, color: THEME.foreground, fontVariantNumeric: "tabular-nums", marginTop: 4 }}>
              {figures[figure]}
            </div>
          </div>
        ))}
      </div>
      <div style={{ alignItems: "flex-end", display: "flex", gap: 8, height: 120 }}>
        {REVENUE.map((value, index) => (
          <div
            key={index}
            style={{
              backgroundColor: index === REVENUE.length - 1 ? THEME.accent : THEME.accentMuted,
              borderRadius: 3,
              flexGrow: 1,
              height: `${(value * 100).toFixed(1)}%`,
            }}
          />
        ))}
      </div>
    </Card>
  )
}

export function OrdersScene({ hovered }: Readonly<{ hovered: number }>) {
  const t = useTranslations("pages.admin.orders")
  const tier = useTranslations("components.custom.pricing.tiers")
  const format = useFormatter()
  const columns = "190px minmax(0, 1fr) 110px 100px 150px"

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
      <PageTitle description={t("description")} title={t("title")} />

      <DataGrid
        columns={columns}
        headers={
          <>
            <HeaderCell sortable>{t("table.headers.placedAt")}</HeaderCell>
            <HeaderCell>{t("table.headers.customer")}</HeaderCell>
            <HeaderCell>{t("table.headers.product")}</HeaderCell>
            <HeaderCell align="end" sortable>
              {t("table.headers.totalAmount")}
            </HeaderCell>
            <HeaderCell>{t("table.headers.status")}</HeaderCell>
          </>
        }
        search={<SearchField caret={false} focused={false} placeholder={t("filters.search")} value="" />}
        shown={PAGE_SIZE}
        total={ORDERS_TOTAL}
      >
        {ORDERS.map((order, index) => (
          <div
            key={order.id}
            style={{ backgroundColor: index === hovered ? THEME.rowHover : "transparent", borderBottom: `1px solid ${THEME.border}` }}
          >
            <Cells columns={columns} height={GRID.ROW - 1}>
              <Checkbox />
              <TwoLines
                mono
                primary={format.dateTime(TODAY - order.days * DAY - (index * 5 + 2) * HOUR, {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: "UTC",
                })}
                secondary={`${order.id}…`}
              />
              <TwoLines primary={order.name} secondary={order.email} />
              <span style={{ ...TEXT.bodySm, color: THEME.foreground }}>{tier(`${order.tier}.name`)}</span>
              <span
                style={{ ...TEXT.bodySm, color: THEME.foreground, fontVariantNumeric: "tabular-nums", fontWeight: 500, textAlign: "right" }}
              >
                {format.number(order.amount, { currency: "USD", maximumFractionDigits: 2, minimumFractionDigits: 2, style: "currency" })}
              </span>
              <span>
                <Badge variant={ORDER_BADGES[order.status]}>{t(`status.${order.status}`)}</Badge>
              </span>
            </Cells>
          </div>
        ))}
      </DataGrid>
    </div>
  )
}
