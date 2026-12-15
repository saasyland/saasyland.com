import { ADMIN_NAVIGATION } from "../../../src/data/navigation"
import { APP_NAME } from "../../../src/presentation/branding"

import type { CSSProperties, ReactNode } from "react"

import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ChevronsUpDown,
  Columns3,
  Download,
  ListFilter,
  type LucideIcon,
  PanelLeft,
  RotateCcw,
  Rows3,
  Rows4,
  Search,
} from "lucide-react"
import { useTranslations } from "use-intl/react"

import { MONO, SANS } from "../fonts"
import { THEME } from "../theme"
import { Mark } from "./mark"

export const SCREEN = { height: 800, scale: 1.25, width: 1280 } as const

export const GRID = { BODY_TOP: 336, HEADER: 40, LEFT: 280, RIGHT: 1256, ROW: 60 } as const

export const PAGE_SIZE = 10

export const TODAY = Date.UTC(2026, 11, 4, 9, 30)
export const DAY = 86_400_000
export const HOUR = 3_600_000

const OPERATOR = { email: "alex@example.com", name: "Alex Morgan" } as const

const SIDEBAR_WIDTH = 256
const BAR_HEIGHT = 56
const LIST_TOP = 12
const GROUP_LABEL = 28
const GROUP_GAP = 12
const ITEM = 32
const ITEM_GAP = 2

export const TEXT = {
  body: { fontSize: 15, letterSpacing: "-0.004em", lineHeight: 1.7 },
  bodySm: { fontSize: 14, letterSpacing: "-0.002em", lineHeight: 1.6 },
  label: { fontSize: 12, fontWeight: 500, letterSpacing: "0.04em", lineHeight: 1.4 },
  spec: { fontSize: 13, lineHeight: 1.5 },
  statement: { fontSize: 21.76, fontWeight: 600, letterSpacing: "-0.018em", lineHeight: 1.5 },
  support: { fontSize: 26.88, fontWeight: 600, letterSpacing: "-0.027em", lineHeight: 1.2 },
  title: { fontSize: 16, fontWeight: 600, letterSpacing: "-0.012em", lineHeight: 1.45 },
} as const satisfies Record<string, CSSProperties>

const GENERATED_ITEMS: readonly string[] = [
  "navigation.auth.admin.dashboard",
  "navigation.products.admin.products",
  "navigation.payments.admin.orders",
  "navigation.auth.admin.userManagement",
  "navigation.auth.admin.settings",
]

const NAVIGATION = ADMIN_NAVIGATION.map((group) => ({
  ...group,
  items: group.items.filter((item) => GENERATED_ITEMS.includes(item.label)),
})).filter(({ items }) => items.length > 0)

export const ADMIN_ITEMS = NAVIGATION.flatMap(({ items, key }) => items.map((item) => ({ ...item, group: key })))

export const adminRow = (label: string): number => ADMIN_ITEMS.findIndex((item) => item.label === label)

export const SIDEBAR_ROW_CENTERS = NAVIGATION.flatMap((group, groupIndex) => {
  const top =
    BAR_HEIGHT +
    LIST_TOP +
    NAVIGATION.slice(0, groupIndex).reduce(
      (height, previous) => height + GROUP_LABEL + previous.items.length * (ITEM + ITEM_GAP) - ITEM_GAP + GROUP_GAP,
      0,
    )

  return group.items.map((_, index) => top + GROUP_LABEL + index * (ITEM + ITEM_GAP) + ITEM / 2)
})

export function Screen({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div
      style={{
        backgroundColor: THEME.background,
        display: "flex",
        fontFamily: SANS,
        height: SCREEN.height,
        left: 0,
        position: "absolute",
        top: 0,
        transform: `scale(${String(SCREEN.scale)})`,
        transformOrigin: "0 0",
        width: SCREEN.width,
      }}
    >
      {children}
    </div>
  )
}

export function Sidebar({ active, pressed }: Readonly<{ active: number; pressed: number }>) {
  const t = useTranslations()
  const groups = useTranslations("pages.admin.sidebar.groups")
  let row = 0

  return (
    <div
      style={{
        backgroundColor: THEME.sidebar,
        borderRight: `1px solid ${THEME.sidebarBorder}`,
        display: "flex",
        flexDirection: "column",
        flexShrink: 0,
        width: SIDEBAR_WIDTH,
      }}
    >
      <div
        style={{
          alignItems: "center",
          borderBottom: `1px solid ${THEME.sidebarBorder}`,
          display: "flex",
          gap: 10,
          height: BAR_HEIGHT,
          padding: "0 20px",
        }}
      >
        <Mark size={22} />
        <span style={{ ...TEXT.body, color: THEME.foreground, fontWeight: 600, letterSpacing: "-0.02em" }}>{APP_NAME}</span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: GROUP_GAP, padding: `${String(LIST_TOP)}px 8px 0` }}>
        {NAVIGATION.map((group) => (
          <div key={group.key}>
            <div
              style={{
                ...TEXT.label,
                alignItems: "center",
                color: THEME.mutedForeground,
                display: "flex",
                height: GROUP_LABEL,
                padding: "0 8px",
                textTransform: "uppercase",
              }}
            >
              {groups(group.key)}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: ITEM_GAP }}>
              {group.items.map((item) => {
                const index = row++
                const isActive = index === active
                const Icon: LucideIcon = item.icon

                return (
                  <div
                    key={item.label}
                    style={{
                      ...TEXT.bodySm,
                      alignItems: "center",
                      backgroundColor: isActive || index === pressed ? THEME.sidebarAccent : "transparent",
                      borderRadius: 6,
                      display: "flex",
                      fontWeight: isActive ? 500 : 400,
                      gap: 10,
                      height: ITEM,
                      padding: "0 8px",
                      position: "relative",
                    }}
                  >
                    <span
                      style={{
                        backgroundColor: isActive ? THEME.accent : "transparent",
                        borderRadius: 999,
                        bottom: 8,
                        left: 0,
                        position: "absolute",
                        top: 8,
                        width: 2,
                      }}
                    />
                    <Icon color={isActive ? THEME.accent : THEME.mutedForeground} size={16} strokeWidth={1.5} />
                    <span style={{ color: isActive ? THEME.foreground : THEME.sidebarForegroundSoft }}>{t(item.label)}</span>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
      <div
        style={{
          alignItems: "center",
          borderTop: `1px solid ${THEME.sidebarBorder}`,
          display: "flex",
          gap: 10,
          marginTop: "auto",
          padding: "12px 16px",
        }}
      >
        <Avatar name={OPERATOR.name} />
        <span style={{ display: "flex", flexDirection: "column", flexGrow: 1, minWidth: 0 }}>
          <span style={{ ...TEXT.bodySm, color: THEME.foreground, fontWeight: 500, lineHeight: 1.3 }}>{OPERATOR.name}</span>
          <span style={{ ...TEXT.spec, color: THEME.mutedForeground, lineHeight: 1.3 }}>{OPERATOR.email}</span>
        </span>
        <ChevronsUpDown color={THEME.mutedForeground} size={16} strokeWidth={1.75} />
      </div>
    </div>
  )
}

export function TopBar({ crumbs, pressed }: Readonly<{ crumbs: readonly string[]; pressed: boolean }>) {
  const t = useTranslations("pages.admin.components")
  const palette = useTranslations("components.custom.command-palette")

  return (
    <div
      style={{
        alignItems: "center",
        borderBottom: `1px solid ${THEME.border}`,
        display: "flex",
        flexShrink: 0,
        height: BAR_HEIGHT,
        justifyContent: "space-between",
        padding: "0 20px",
      }}
    >
      <div style={{ ...TEXT.bodySm, alignItems: "center", color: THEME.mutedForeground, display: "flex", gap: 8 }}>
        <PanelLeft color={THEME.mutedForeground} size={16} strokeWidth={1.75} />
        <span style={{ backgroundColor: THEME.border, height: 16, margin: "0 4px", width: 1 }} />
        {[t("breadcrumbs.home"), ...crumbs].map((crumb, index, all) => (
          <span key={crumb} style={{ alignItems: "center", display: "flex", gap: 8 }}>
            {index > 0 && <span style={{ color: THEME.mutedForeground, opacity: 0.5 }}>/</span>}
            <span
              style={{
                color: index === all.length - 1 ? THEME.foreground : THEME.mutedForeground,
                fontWeight: index === all.length - 1 ? 500 : 400,
              }}
            >
              {crumb}
            </span>
          </span>
        ))}
      </div>
      <div
        style={{
          ...TEXT.bodySm,
          alignItems: "center",
          backgroundColor: pressed ? THEME.muted : THEME.background,
          border: `1px solid ${pressed ? THEME.borderLit : THEME.border}`,
          borderRadius: 6,
          color: pressed ? THEME.foreground : THEME.mutedForeground,
          display: "flex",
          gap: 8,
          height: 32,
          padding: "0 6px 0 10px",
          width: 256,
        }}
      >
        <Search size={14} strokeWidth={1.75} />
        <span style={{ flexGrow: 1 }}>{palette("admin.title")}</span>
        <span style={{ display: "flex", gap: 4 }}>
          <Kbd>⌘</Kbd>
          <Kbd>K</Kbd>
        </span>
      </div>
    </div>
  )
}

export function Kbd({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <span
      style={{
        alignItems: "center",
        backgroundColor: THEME.muted,
        borderRadius: 4,
        color: THEME.mutedForeground,
        display: "inline-flex",
        fontFamily: SANS,
        fontSize: 11,
        fontWeight: 500,
        height: 20,
        padding: "0 5px",
      }}
    >
      {children}
    </span>
  )
}

export function PageTitle({ actions, description, title }: Readonly<{ actions?: ReactNode; description?: string; title: string }>) {
  return (
    <div
      style={{
        alignItems: "flex-end",
        borderBottom: `1px solid ${THEME.border}`,
        display: "flex",
        justifyContent: "space-between",
        paddingBottom: 24,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <div style={{ ...TEXT.statement, color: THEME.foreground }}>{title}</div>
        {description !== undefined && <div style={{ ...TEXT.bodySm, color: THEME.mutedForeground, maxWidth: 672 }}>{description}</div>}
      </div>
      {actions}
    </div>
  )
}

export function PrimaryButton({ children, icon: Icon }: Readonly<{ children: ReactNode; icon: LucideIcon }>) {
  return (
    <span
      style={{
        ...TEXT.bodySm,
        alignItems: "center",
        backgroundColor: THEME.foreground,
        borderRadius: 6,
        color: THEME.background,
        display: "inline-flex",
        fontWeight: 500,
        gap: 8,
        height: 36,
        padding: "0 12px",
      }}
    >
      <Icon size={16} strokeWidth={1.75} />
      {children}
    </span>
  )
}

export function IconButton({ icon: Icon }: Readonly<{ icon: LucideIcon }>) {
  return (
    <span
      style={{
        alignItems: "center",
        border: `1px solid ${THEME.border}`,
        borderRadius: 6,
        color: THEME.foreground,
        display: "flex",
        height: 32,
        justifyContent: "center",
        width: 36,
      }}
    >
      <Icon size={16} strokeWidth={1.75} />
    </span>
  )
}

export function OutlineButton({ children, icon: Icon }: Readonly<{ children: ReactNode; icon?: LucideIcon }>) {
  return (
    <span
      style={{
        ...TEXT.bodySm,
        alignItems: "center",
        backgroundColor: THEME.background,
        border: `1px solid ${THEME.border}`,
        borderRadius: 6,
        color: THEME.foreground,
        display: "inline-flex",
        fontWeight: 500,
        gap: 8,
        height: 32,
        padding: "0 12px",
      }}
    >
      {Icon !== undefined && <Icon size={16} strokeWidth={1.75} />}
      {children}
    </span>
  )
}

export function Card({ children, style }: Readonly<{ children: ReactNode; style?: CSSProperties }>) {
  return (
    <div
      style={{
        backgroundColor: THEME.card,
        border: `1px solid ${THEME.border}`,
        borderRadius: 10,
        overflow: "hidden",
        ...style,
      }}
    >
      {children}
    </div>
  )
}

export function Avatar({ name }: Readonly<{ name: string }>) {
  return (
    <span
      style={{
        ...TEXT.label,
        alignItems: "center",
        backgroundColor: THEME.muted,
        borderRadius: 999,
        color: THEME.foreground,
        display: "flex",
        flexShrink: 0,
        fontWeight: 600,
        height: 32,
        justifyContent: "center",
        width: 32,
      }}
    >
      {name
        .split(" ")
        .map((part) => part.charAt(0))
        .join("")}
    </span>
  )
}

export const BADGE = {
  accent: { background: THEME.accentSoft, border: THEME.accentEdge, color: THEME.accent },
  destructive: { background: THEME.destructiveSoft, border: THEME.destructiveEdge, color: THEME.destructiveText },
  neutral: { background: THEME.muted, border: THEME.border, color: THEME.mutedForeground },
  warning: { background: THEME.warningSoft, border: THEME.warningEdge, color: THEME.warningText },
} as const

export function Badge({ children, variant }: Readonly<{ children: ReactNode; variant: keyof typeof BADGE }>) {
  const { background, border, color } = BADGE[variant]

  return (
    <span
      style={{
        ...TEXT.label,
        alignItems: "center",
        backgroundColor: background,
        border: `1px solid ${border}`,
        borderRadius: 6,
        color,
        display: "inline-flex",
        height: 22,
        letterSpacing: 0,
        padding: "0 10px",
      }}
    >
      {children}
    </span>
  )
}

export function Mono({ children, style }: Readonly<{ children: ReactNode; style?: CSSProperties }>) {
  return <span style={{ fontFamily: MONO, ...style }}>{children}</span>
}

export function Cells({ children, columns, height }: Readonly<{ children: ReactNode; columns: string; height: number }>) {
  return (
    <div style={{ alignItems: "center", display: "grid", gap: 16, gridTemplateColumns: `20px ${columns}`, height, padding: "0 16px" }}>
      {children}
    </div>
  )
}

export function Checkbox() {
  return <span style={{ border: `1px solid ${THEME.input}`, borderRadius: 4, height: 16, width: 16 }} />
}

export function HeaderCell({ children, align, sortable }: Readonly<{ align?: "end"; children: ReactNode; sortable?: boolean }>) {
  return (
    <span
      style={{
        ...TEXT.bodySm,
        alignItems: "center",
        color: THEME.foreground,
        display: "flex",
        fontWeight: 500,
        gap: 6,
        justifyContent: align === "end" ? "flex-end" : "flex-start",
        whiteSpace: "nowrap",
      }}
    >
      {children}
      {sortable === true && <ChevronsUpDown color={THEME.mutedForeground} size={14} strokeWidth={1.75} />}
    </span>
  )
}

export function TwoLines({ primary, secondary, mono }: Readonly<{ mono?: boolean; primary: ReactNode; secondary: string }>) {
  return (
    <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
      <span style={{ ...TEXT.bodySm, color: THEME.foreground, fontWeight: 500, lineHeight: 1.35, whiteSpace: "nowrap" }}>{primary}</span>
      {mono === true ? (
        <Mono style={{ ...TEXT.spec, color: THEME.mutedForeground, lineHeight: 1.35 }}>{secondary}</Mono>
      ) : (
        <span style={{ ...TEXT.spec, color: THEME.mutedForeground, lineHeight: 1.35 }}>{secondary}</span>
      )}
    </span>
  )
}

export function SearchField({
  caret,
  focused,
  placeholder,
  value,
}: Readonly<{ caret: boolean; focused: boolean; placeholder: string; value: string }>) {
  return (
    <div
      style={{
        ...TEXT.bodySm,
        alignItems: "center",
        backgroundColor: THEME.inputGround,
        border: `1px solid ${focused ? THEME.accent : THEME.input}`,
        borderRadius: 6,
        boxShadow: focused ? `0 0 0 3px ${THEME.accentDim}` : "none",
        display: "flex",
        flexGrow: 1,
        gap: 8,
        height: 32,
        padding: "0 10px",
      }}
    >
      <Search color={THEME.mutedForeground} size={16} strokeWidth={1.75} />
      <span style={{ color: value.length > 0 ? THEME.foreground : THEME.mutedForeground }}>{value.length > 0 ? value : placeholder}</span>
      {caret && <span style={{ backgroundColor: THEME.foreground, height: 16, marginLeft: -7, width: 1 }} />}
    </div>
  )
}

export function DataGrid({
  children,
  columns,
  headers,
  search,
  shown,
  total,
}: Readonly<{
  children: ReactNode
  columns: string
  headers: ReactNode
  search: ReactNode
  shown: number
  total: number
}>) {
  const grid = useTranslations("components.custom.data-grid")

  return (
    <Card>
      <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: 10 }}>
        <div style={{ alignItems: "center", display: "flex", gap: 8 }}>
          {search}
          <span style={{ display: "flex" }}>
            <IconButton icon={Rows4} />
            <span style={{ marginLeft: -1 }}>
              <IconButton icon={Rows3} />
            </span>
          </span>
          <IconButton icon={Columns3} />
          <IconButton icon={Download} />
          <span
            style={{ alignItems: "center", color: THEME.mutedForeground, display: "flex", height: 32, justifyContent: "center", width: 36 }}
          >
            <RotateCcw size={16} strokeWidth={1.75} />
          </span>
        </div>
        <span>
          <OutlineButton icon={ListFilter}>{grid("filters.filter")}</OutlineButton>
        </span>
      </div>
      <div
        style={{ backgroundColor: THEME.footerGround, borderBottom: `1px solid ${THEME.border}`, borderTop: `1px solid ${THEME.border}` }}
      >
        <Cells columns={columns} height={GRID.HEADER - 1}>
          <Checkbox />
          {headers}
        </Cells>
      </div>
      {children}
      <div
        style={{
          ...TEXT.bodySm,
          alignItems: "center",
          color: THEME.mutedForeground,
          display: "flex",
          gap: 16,
          height: 52,
          padding: "0 12px",
        }}
      >
        <span>{grid("pagination.rowsPerPage")}</span>
        <span
          style={{
            alignItems: "center",
            border: `1px solid ${THEME.input}`,
            borderRadius: 6,
            color: THEME.foreground,
            display: "flex",
            gap: 18,
            height: 32,
            padding: "0 10px",
          }}
        >
          {PAGE_SIZE}
          <ChevronDown color={THEME.mutedForeground} size={14} strokeWidth={1.75} />
        </span>
        <span style={{ color: THEME.foreground }}>{grid("pagination.range", { from: 1, to: shown, total })}</span>
        <span style={{ flexGrow: 1 }} />
        <span style={{ color: THEME.foreground }}>{grid("pagination.page", { current: 1, total: Math.ceil(total / PAGE_SIZE) })}</span>
        <span style={{ display: "flex", gap: 6 }}>
          {[ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight].map((Icon, index) => (
            <span
              key={index}
              style={{
                alignItems: "center",
                border: `1px solid ${THEME.border}`,
                borderRadius: 6,
                color: total > shown && index > 1 ? THEME.foreground : THEME.mutedForeground,
                display: "flex",
                height: 28,
                justifyContent: "center",
                opacity: total > shown && index > 1 ? 1 : 0.5,
                width: 28,
              }}
            >
              <Icon size={14} strokeWidth={1.75} />
            </span>
          ))}
        </span>
      </div>
    </Card>
  )
}
