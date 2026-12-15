import { ADMIN_DASHBOARD_ACTIONS } from "../../../src/data/navigation"

import { CornerDownLeft, Ellipsis, Globe, type LucideIcon, MailQuestion, Package, Search, UserPlus, UsersRound } from "lucide-react"
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion"
import { useFormatter, useTranslations } from "use-intl/react"

import {
  ADMIN_ITEMS,
  Avatar,
  Badge,
  Cells,
  Checkbox,
  DAY,
  DataGrid,
  GRID,
  HeaderCell,
  Kbd,
  OutlineButton,
  PAGE_SIZE,
  PageTitle,
  PrimaryButton,
  SIDEBAR_ROW_CENTERS,
  Screen,
  SearchField,
  Sidebar,
  TEXT,
  TODAY,
  TopBar,
  TwoLines,
  adminRow,
} from "../components/console"
import { CUSTOMERS_TAB, OrdersScene, RevenueCard } from "../components/console-payments"
import { Cursor, cursorAt, isPressing } from "../components/cursor"
import { Plate } from "../components/plate"
import { FPS, THEME, TOUR_DURATION } from "../theme"
import type { VideoProps } from "../props"

const at = (seconds: number) => Math.round(seconds * FPS)

const EASE = Easing.bezier(0.16, 1, 0.3, 1)
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const

const SCENE = { DASHBOARD: "dashboard", ORDERS: "orders", USERS: "users" } as const

type Scene = (typeof SCENE)[keyof typeof SCENE]

const CUT = { ORDERS: at(5.7), RETURN: at(9.3), USERS: at(2.65) } as const
const LEAVE = at(0.08)
const ENTER = at(0.4)

const PALETTE = { CLOSE: at(2.6), OPEN: at(1.45), TYPED: 3, TYPING: at(1.85) } as const
const SEARCH = { CLICK: at(3.45), FILTER: at(4.35), TYPED: "chen", TYPING: at(3.65) } as const
const KEYSTROKE = at(0.15)

const USERS_LABEL = "navigation.auth.admin.userManagement"
const VIEW_SITE = { icon: Globe, label: "navigation.auth.command.viewSite" } as const

const ROW = {
  DASHBOARD: adminRow("navigation.auth.admin.dashboard"),
  ORDERS: adminRow("navigation.payments.admin.orders"),
  USERS: adminRow(USERS_LABEL),
} as const

const SIDEBAR_CLICKS = [
  { click: at(5.65), row: ROW.ORDERS },
  { click: at(9.25), row: ROW.DASHBOARD },
] as const

const CLICKS = [PALETTE.OPEN, SEARCH.CLICK, ...SIDEBAR_CLICKS.map(({ click }) => click)] as const

const SIDEBAR_X = 112
const REST = { x: 1088, y: 150 } as const
const SEARCH_BUTTON = { x: 1131, y: 27 } as const
const SEARCH_FIELD = { x: 420, y: 310 } as const

const orderRow = (index: number) => GRID.BODY_TOP + GRID.ROW * index + GRID.ROW / 2

const PATH = [
  { frame: 0, x: REST.x, y: REST.y },
  { frame: at(0.95), x: REST.x, y: REST.y },
  { frame: at(1.4), x: SEARCH_BUTTON.x, y: SEARCH_BUTTON.y },
  { frame: at(2.75), x: SEARCH_BUTTON.x, y: SEARCH_BUTTON.y },
  { frame: at(3.4), x: SEARCH_FIELD.x, y: SEARCH_FIELD.y },
  { frame: at(4.8), x: SEARCH_FIELD.x, y: SEARCH_FIELD.y },
  { frame: at(5.6), x: SIDEBAR_X, y: SIDEBAR_ROW_CENTERS[ROW.ORDERS] ?? 0 },
  { frame: at(6.2), x: SIDEBAR_X, y: SIDEBAR_ROW_CENTERS[ROW.ORDERS] ?? 0 },
  { frame: at(6.9), x: 720, y: orderRow(1) },
  { frame: at(7.6), x: 720, y: orderRow(1) },
  { frame: at(8.2), x: 720, y: orderRow(3) },
  { frame: at(8.6), x: 720, y: orderRow(3) },
  { frame: at(9.2), x: SIDEBAR_X, y: SIDEBAR_ROW_CENTERS[ROW.DASHBOARD] ?? 0 },
  { frame: at(9.7), x: SIDEBAR_X, y: SIDEBAR_ROW_CENTERS[ROW.DASHBOARD] ?? 0 },
  { frame: at(11.0), x: REST.x, y: REST.y },
  { frame: at(12), x: REST.x, y: REST.y },
] as const

const STATS = [
  { icon: UsersRound, label: "dashboard.auth.registeredUsers", value: 2841 },
  { icon: Package, label: "dashboard.products.totalProducts", value: 4 },
  { icon: MailQuestion, label: "dashboard.auth.pendingVerification", value: 12 },
] as const satisfies readonly { icon: LucideIcon; label: string; value: number }[]

const ROLE = { ADMIN: "admin", CUSTOMER: "customer" } as const
const STATUS = { ACTIVE: "active", PENDING: "pending" } as const

const USERS = [
  { days: 0, email: "maya.chen@example.com", name: "Maya Chen", role: ROLE.CUSTOMER, status: STATUS.ACTIVE },
  { days: 0, email: "jonas.weber@example.com", name: "Jonas Weber", role: ROLE.CUSTOMER, status: STATUS.PENDING },
  { days: 1, email: "aisha.okafor@example.com", name: "Aisha Okafor", role: ROLE.CUSTOMER, status: STATUS.ACTIVE },
  { days: 2, email: "wei.chen@example.com", name: "Wei Chen", role: ROLE.CUSTOMER, status: STATUS.ACTIVE },
  { days: 3, email: "lucas.martin@example.com", name: "Lucas Martin", role: ROLE.CUSTOMER, status: STATUS.ACTIVE },
  { days: 5, email: "sofia.rossi@example.com", name: "Sofia Rossi", role: ROLE.CUSTOMER, status: STATUS.ACTIVE },
  { days: 8, email: "zofia.nowak@example.com", name: "Zofia Nowak", role: ROLE.ADMIN, status: STATUS.ACTIVE },
  { days: 12, email: "kenji.sato@example.com", name: "Kenji Sato", role: ROLE.CUSTOMER, status: STATUS.ACTIVE },
] as const

const USERS_TOTAL = 2841

const USER_BADGES = { [STATUS.ACTIVE]: "accent", [STATUS.PENDING]: "warning" } as const

const typed = (frame: number, start: number, text: string) =>
  Array.from(text)
    .slice(0, Math.max(0, Math.floor((frame - start) / KEYSTROKE) + 1))
    .join("")

const sceneAt = (frame: number): Scene => {
  if (frame >= CUT.ORDERS && frame < CUT.RETURN) {
    return SCENE.ORDERS
  }

  return frame >= CUT.USERS && frame < CUT.ORDERS ? SCENE.USERS : SCENE.DASHBOARD
}

const scenePresence = (frame: number, scene: Scene) => {
  const windows = {
    [SCENE.DASHBOARD]: [
      [-(LEAVE + ENTER), CUT.USERS],
      [CUT.RETURN, TOUR_DURATION],
    ],
    [SCENE.ORDERS]: [[CUT.ORDERS, CUT.RETURN]],
    [SCENE.USERS]: [[CUT.USERS, CUT.ORDERS]],
  }[scene]
  const shown = windows.find(([start = 0, end = 0]) => frame >= start && frame < end + LEAVE)

  if (shown === undefined) {
    return 0
  }

  const [start = 0, end = 0] = shown
  const leaving = interpolate(frame, [end, end + LEAVE], [1, 0], CLAMP)

  return Math.min(leaving, interpolate(frame, [start + LEAVE, start + LEAVE + ENTER], [0, 1], { ...CLAMP, easing: EASE }))
}

function DashboardScene() {
  const t = useTranslations()
  const format = useFormatter()
  const dashboard = useTranslations("pages.admin.dashboard")

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
      <PageTitle
        actions={
          <div style={{ display: "flex", gap: 8 }}>
            {ADMIN_DASHBOARD_ACTIONS.map((action) => (
              <OutlineButton icon={action.icon} key={action.label}>
                {t(action.label)}
              </OutlineButton>
            ))}
          </div>
        }
        title={dashboard("metadata.title")}
      />

      <div
        style={{
          backgroundColor: THEME.border,
          border: `1px solid ${THEME.border}`,
          borderRadius: 10,
          display: "grid",
          gap: 1,
          gridTemplateColumns: "repeat(3, 1fr)",
          overflow: "hidden",
        }}
      >
        {STATS.map((stat) => (
          <div key={stat.label} style={{ backgroundColor: THEME.card, display: "flex", flexDirection: "column", gap: 16, padding: 20 }}>
            <div style={{ alignItems: "flex-start", display: "flex", justifyContent: "space-between" }}>
              <span style={{ ...TEXT.bodySm, color: THEME.mutedForeground }}>{t(stat.label)}</span>
              <span
                style={{
                  alignItems: "center",
                  backgroundColor: THEME.background,
                  border: `1px solid ${THEME.border}`,
                  borderRadius: 6,
                  color: THEME.mutedForeground,
                  display: "flex",
                  height: 32,
                  justifyContent: "center",
                  width: 32,
                }}
              >
                <stat.icon size={16} strokeWidth={1.75} />
              </span>
            </div>
            <span style={{ ...TEXT.support, color: THEME.foreground, fontVariantNumeric: "tabular-nums" }}>
              {format.number(stat.value)}
            </span>
          </div>
        ))}
      </div>

      <RevenueCard />
    </div>
  )
}

function UsersScene({ frame }: Readonly<{ frame: number }>) {
  const t = useTranslations("pages.admin.users")
  const tabs = useTranslations("navigation")
  const format = useFormatter()
  const query = frame >= SEARCH.TYPING ? typed(frame, SEARCH.TYPING, SEARCH.TYPED) : ""
  const filtered = interpolate(frame, [SEARCH.FILTER, SEARCH.FILTER + at(0.35)], [0, 1], { ...CLAMP, easing: EASE })
  const matches = USERS.filter((user) => user.name.toLowerCase().includes(SEARCH.TYPED))
  const columns = "minmax(0, 1fr) 110px 120px 170px 150px 24px"

  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <div style={{ ...TEXT.statement, color: THEME.foreground }}>{t("title")}</div>
        <div style={{ ...TEXT.bodySm, color: THEME.mutedForeground }}>{t("description")}</div>
      </div>
      <div style={{ ...TEXT.bodySm, borderBottom: `1px solid ${THEME.border}`, display: "flex", gap: 24, marginTop: 20 }}>
        {["auth.userTabs.allUsers", CUSTOMERS_TAB].map((tab, index) => (
          <span
            key={tab}
            style={{
              borderBottom: `2px solid ${index === 0 ? THEME.foreground : "transparent"}`,
              color: index === 0 ? THEME.foreground : THEME.mutedForeground,
              fontWeight: index === 0 ? 500 : 400,
              marginBottom: -1,
              padding: "0 4px 8px",
            }}
          >
            {tabs(tab)}
          </span>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 32 }}>
        <PrimaryButton icon={UserPlus}>{t("actions.addUser")}</PrimaryButton>
      </div>

      <div style={{ marginTop: 20 }}>
        <DataGrid
          columns={columns}
          headers={
            <>
              <HeaderCell sortable>{t("table.headers.user")}</HeaderCell>
              <HeaderCell sortable>{t("table.headers.role")}</HeaderCell>
              <HeaderCell sortable>{t("table.headers.status")}</HeaderCell>
              <HeaderCell sortable>{t("table.headers.emailVerified")}</HeaderCell>
              <HeaderCell sortable>{t("table.headers.createdAt")}</HeaderCell>
              <span />
            </>
          }
          search={
            <SearchField
              caret={frame >= SEARCH.CLICK && Math.floor(frame / at(0.5)) % 2 === 0}
              focused={frame >= SEARCH.CLICK}
              placeholder={t("table.search")}
              value={query}
            />
          }
          shown={frame >= SEARCH.FILTER ? matches.length : PAGE_SIZE}
          total={frame >= SEARCH.FILTER ? matches.length : USERS_TOTAL}
        >
          {USERS.map((user) => {
            const presence = matches.includes(user) ? 1 : 1 - filtered

            return (
              <div key={user.email} style={{ height: GRID.ROW * presence, opacity: presence, overflow: "hidden" }}>
                <div style={{ borderBottom: `1px solid ${THEME.border}` }}>
                  <Cells columns={columns} height={GRID.ROW - 1}>
                    <Checkbox />
                    <span style={{ alignItems: "center", display: "flex", gap: 12, minWidth: 0 }}>
                      <Avatar name={user.name} />
                      <TwoLines primary={user.name} secondary={user.email} />
                    </span>
                    <span style={{ ...TEXT.bodySm, color: THEME.foreground }}>{t(`filters.role.options.${user.role}`)}</span>
                    <span>
                      <Badge variant={USER_BADGES[user.status]}>{t(`filters.status.options.${user.status}`)}</Badge>
                    </span>
                    <span style={{ ...TEXT.bodySm, color: THEME.foreground }}>
                      {t(`table.booleans.${user.status === STATUS.ACTIVE ? "yes" : "no"}`)}
                    </span>
                    <span style={{ ...TEXT.bodySm, color: THEME.foreground, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                      {format.dateTime(TODAY - user.days * DAY, { dateStyle: "medium" })}
                    </span>
                    <Ellipsis color={THEME.mutedForeground} size={16} strokeWidth={1.75} />
                  </Cells>
                </div>
              </div>
            )
          })}
        </DataGrid>
      </div>
    </div>
  )
}

function PaletteRow({
  detail,
  icon: Icon,
  selected,
  title,
}: Readonly<{ detail?: string; icon: LucideIcon; selected: boolean; title: string }>) {
  return (
    <div
      style={{
        alignItems: "center",
        backgroundColor: selected ? THEME.muted : "transparent",
        borderRadius: 6,
        display: "flex",
        gap: 12,
        padding: "6px 8px",
      }}
    >
      <span
        style={{
          alignItems: "center",
          backgroundColor: THEME.background,
          border: `1px solid ${selected ? THEME.borderLit : THEME.border}`,
          borderRadius: 4,
          color: selected ? THEME.foreground : THEME.mutedForeground,
          display: "flex",
          flexShrink: 0,
          height: 32,
          justifyContent: "center",
          width: 32,
        }}
      >
        <Icon size={16} strokeWidth={1.75} />
      </span>
      <span style={{ display: "flex", flexDirection: "column", flexGrow: 1 }}>
        <span style={{ ...TEXT.bodySm, color: THEME.foreground, fontWeight: 500, lineHeight: 1.4 }}>{title}</span>
        {detail !== undefined && <span style={{ ...TEXT.spec, color: THEME.mutedForeground, lineHeight: 1.4 }}>{detail}</span>}
      </span>
      {selected && <CornerDownLeft color={THEME.mutedForeground} size={14} strokeWidth={1.75} />}
    </div>
  )
}

function Palette({ frame }: Readonly<{ frame: number }>) {
  const t = useTranslations()
  const palette = useTranslations("components.custom.command-palette")
  const groups = useTranslations("pages.admin.sidebar.groups")
  const open = interpolate(frame, [PALETTE.OPEN, PALETTE.OPEN + at(0.2), PALETTE.CLOSE, PALETTE.CLOSE + at(0.14)], [0, 1, 1, 0], {
    ...CLAMP,
    easing: EASE,
  })
  const target = Array.from(t(USERS_LABEL)).slice(0, PALETTE.TYPED).join("").toLocaleLowerCase()
  const query = frame >= PALETTE.TYPING ? typed(frame, PALETTE.TYPING, target) : ""
  const matches = (label: string) => t(label).toLocaleLowerCase().includes(query)
  const actions = [VIEW_SITE].filter((action) => matches(action.label))
  const pages = ADMIN_ITEMS.filter((item) => matches(item.label))
  const heading = { ...TEXT.label, color: THEME.mutedForeground, padding: "6px 8px" }

  if (open === 0) {
    return null
  }

  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        backdropFilter: `blur(${(4 * open).toFixed(2)}px)`,
        backgroundColor: `oklch(0 0 0 / ${(0.5 * open).toFixed(3)})`,
      }}
    >
      <div
        style={{
          backgroundColor: THEME.popover,
          border: `1px solid ${THEME.border}`,
          borderRadius: 10,
          boxShadow: "0 24px 60px oklch(0 0 0 / 0.45)",
          marginTop: 96,
          opacity: open,
          overflow: "hidden",
          transform: `scale(${(0.97 + 0.03 * open).toFixed(4)})`,
          width: 576,
        }}
      >
        <div
          style={{
            alignItems: "center",
            borderBottom: `1px solid ${THEME.border}`,
            display: "flex",
            gap: 12,
            height: 52,
            padding: "0 16px",
          }}
        >
          <Search color={THEME.mutedForeground} size={16} strokeWidth={1.75} />
          <span style={{ ...TEXT.body, color: query.length > 0 ? THEME.foreground : THEME.mutedForeground }}>
            {query.length > 0 ? query : palette("admin.placeholder")}
          </span>
        </div>
        <div style={{ padding: 8 }}>
          {actions.length > 0 && <div style={heading}>{palette("groups.actions")}</div>}
          {actions.map((action) => (
            <PaletteRow icon={action.icon} key={action.label} selected={false} title={t(action.label)} />
          ))}
          <div style={heading}>{palette("groups.pages")}</div>
          {pages.map((item) => (
            <PaletteRow
              detail={groups(item.group)}
              icon={item.icon}
              key={item.label}
              selected={query === target && item.label === USERS_LABEL}
              title={t(item.label)}
            />
          ))}
        </div>
        <div
          style={{
            ...TEXT.spec,
            alignItems: "center",
            borderTop: `1px solid ${THEME.border}`,
            color: THEME.mutedForeground,
            display: "flex",
            gap: 16,
            padding: "10px 16px",
          }}
        >
          <span style={{ alignItems: "center", display: "flex", gap: 6 }}>
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd>
            {t("navigation.auth.shortcuts.move")}
          </span>
          <span style={{ alignItems: "center", display: "flex", gap: 6 }}>
            <Kbd>↵</Kbd>
            {t("navigation.auth.shortcuts.open")}
          </span>
          <span style={{ alignItems: "center", display: "flex", gap: 6 }}>
            <Kbd>esc</Kbd>
            {t("navigation.auth.shortcuts.close")}
          </span>
        </div>
      </div>
    </AbsoluteFill>
  )
}

const CRUMBS = {
  [SCENE.DASHBOARD]: ["navigation.auth.admin.dashboard"],
  [SCENE.ORDERS]: ["navigation.payments.admin.orders"],
  [SCENE.USERS]: [USERS_LABEL, "navigation.auth.userTabs.allUsers"],
} as const

const ACTIVE = { [SCENE.DASHBOARD]: ROW.DASHBOARD, [SCENE.ORDERS]: ROW.ORDERS, [SCENE.USERS]: ROW.USERS } as const

function Tour() {
  const t = useTranslations()
  const frame = useCurrentFrame()
  const scene = sceneAt(frame)
  const pressedRow = SIDEBAR_CLICKS.find(({ click }) => isPressing(frame, click))?.row ?? -1
  const pointer = cursorAt(frame, PATH)
  const hovered =
    pointer.x > GRID.LEFT && pointer.x < GRID.RIGHT && pointer.y >= GRID.BODY_TOP ? Math.floor((pointer.y - GRID.BODY_TOP) / GRID.ROW) : -1

  const scenes = {
    [SCENE.DASHBOARD]: <DashboardScene />,
    [SCENE.ORDERS]: <OrdersScene hovered={hovered} />,
    [SCENE.USERS]: <UsersScene frame={frame} />,
  }

  return (
    <AbsoluteFill>
      <Screen>
        <Sidebar active={ACTIVE[scene]} pressed={pressedRow} />
        <div style={{ display: "flex", flexDirection: "column", flexGrow: 1, minWidth: 0, position: "relative" }}>
          <TopBar crumbs={CRUMBS[scene].map((crumb) => t(crumb))} pressed={isPressing(frame, PALETTE.OPEN)} />
          <div style={{ flexGrow: 1, overflow: "hidden", position: "relative" }}>
            {Object.values(SCENE).map((key) => {
              const presence = scenePresence(frame, key)

              return (
                presence > 0 && (
                  <div
                    key={key}
                    style={{
                      inset: 0,
                      opacity: presence,
                      padding: "28px 24px",
                      position: "absolute",
                      translate: `0 ${((1 - presence) * 8).toFixed(2)}px`,
                    }}
                  >
                    {scenes[key]}
                  </div>
                )
              )
            })}
          </div>
        </div>
        <Palette frame={frame} />
        <Cursor clicks={CLICKS} frame={frame} path={PATH} />
      </Screen>
    </AbsoluteFill>
  )
}

export function AppTour({ locale, messages }: VideoProps) {
  return (
    <Plate ground={THEME.background} locale={locale} messages={messages} seam={false}>
      <Tour />
    </Plate>
  )
}
