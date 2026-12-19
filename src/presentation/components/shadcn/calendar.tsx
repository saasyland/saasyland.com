import type { ComponentProps, ReactNode } from "react"

import { cva } from "class-variance-authority"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import {
  Calendar as AriaCalendar,
  CalendarGridHeader as AriaCalendarGridHeader,
  RangeCalendar as AriaRangeCalendar,
  CalendarCell,
  type CalendarCellRenderProps,
  CalendarGrid,
  CalendarGridBody,
  CalendarHeaderCell,
  CalendarHeading,
  CalendarMonthPicker,
  type CalendarProps,
  CalendarYearPicker,
  type DateValue,
  type RangeCalendarProps,
} from "react-aria-components"
import type { CalendarHeadingProps, CalendarYearPickerProps } from "react-aria/useCalendar"

import { cn } from "~/src/lib/cn"

import { Button, buttonVariants } from "~/src/presentation/components/shadcn/button"
import { CalendarPickerSelect } from "~/src/presentation/components/shadcn/calendar-picker-select"

const DEFAULT_VISIBLE_MONTH_COUNT = 1

type HeaderFormat = NonNullable<CalendarHeadingProps["format"]>
type YearFormat = NonNullable<CalendarYearPickerProps["format"]>

type CalendarRenderCell = (renderProps: CalendarCellRenderProps & { defaultChildren: ReactNode | undefined }) => ReactNode

const CALENDAR_DAY_BUTTON_CLASSNAME = cn(
  buttonVariants({ size: "icon", variant: "ghost" }),
  "relative isolate z-10 flex aspect-square h-full w-full min-w-(--cell-size) flex-col gap-1 border-0 leading-none font-normal group-data-[focused=true]/day:relative group-data-[focused=true]/day:z-10 group-data-[focused=true]/day:border-ring group-data-[focused=true]/day:ring-[3px] group-data-[focused=true]/day:ring-ring/50 data-[range-end=true]:rounded-md data-[range-end=true]:rounded-r-md data-[range-end=true]:bg-primary data-[range-end=true]:text-primary-foreground data-[range-middle=true]:rounded-none data-[range-middle=true]:bg-muted data-[range-middle=true]:text-foreground data-[range-start=true]:rounded-md data-[range-start=true]:rounded-l-md data-[range-start=true]:bg-primary data-[range-start=true]:text-primary-foreground data-[selected-single=true]:bg-primary data-[selected-single=true]:text-primary-foreground dark:hover:text-foreground [&>span]:text-spec [&>span]:opacity-70",
)

const cellVariants = cva(
  "group/day relative mt-2 aspect-square h-full w-full cursor-default rounded-md p-0 text-center select-none [&:is(:last-child>[data-selected=true])>div]:rounded-r-md",
  {
    variants: {
      isDisabled: {
        true: "text-muted-foreground opacity-50",
      },
      isOutsideMonth: {
        true: "text-muted-foreground aria-selected:text-muted-foreground",
      },
      isSelectionEnd: {
        true: "relative isolate z-0 rounded-r-md bg-muted after:absolute after:inset-y-0 after:left-0 after:w-4 after:bg-muted",
      },
      isSelectionStart: {
        true: "relative isolate z-0 rounded-l-md bg-muted after:absolute after:inset-y-0 after:right-0 after:w-4 after:bg-muted",
      },
      isToday: {
        true: "rounded-md bg-muted text-foreground data-[selected=true]:rounded-none",
      },
      isUnavailable: {
        true: "text-muted-foreground opacity-50 [&>div]:line-through",
      },
      showWeekNumber: {
        false: "[&:is(:first-child>[data-selected=true])>div]:rounded-l-md",
        true: "[&:is(:nth-child(2)>[data-selected=true])>div]:rounded-l-md",
      },
    },
  },
)

const toYearFormat = ({ era, year }: HeaderFormat = {}): YearFormat | undefined => {
  if (era === undefined && year === undefined) {
    return
  }

  return { ...(era !== undefined && { era }), ...(year !== undefined && { year }) }
}

interface CalendarExtraProps {
  buttonVariant?: ComponentProps<typeof Button>["variant"] | undefined
  captionLayout?: "label" | "dropdown" | undefined
  headerFormat?: HeaderFormat | undefined
  numberOfMonths?: number | undefined
  renderCell?: CalendarRenderCell | undefined
  showWeekNumber?: boolean | undefined
}

const Calendar = <TValue extends DateValue, TSelectionMode extends "single" | "multiple" = "single">(
  props: Omit<CalendarProps<TValue, TSelectionMode>, "visibleDuration"> & CalendarExtraProps,
) => (
  <AriaCalendar
    {...props}
    className={cn(
      "group/calendar w-fit bg-background p-2 [--cell-size:--spacing(7)] in-data-[slot=card-content]:bg-transparent in-data-[slot=popover-content]:bg-transparent",
      props.className,
    )}
    data-slot="calendar"
    visibleDuration={{ months: props.numberOfMonths ?? DEFAULT_VISIBLE_MONTH_COUNT }}
  >
    <CalendarInner {...props} />
  </AriaCalendar>
)

const RangeCalendar = <TValue extends DateValue>(props: RangeCalendarProps<TValue> & CalendarExtraProps) => (
  <AriaRangeCalendar
    {...props}
    className={cn(
      "group/calendar w-fit bg-background p-2 [--cell-size:--spacing(7)] in-data-[slot=card-content]:bg-transparent in-data-[slot=popover-content]:bg-transparent",
      props.className,
    )}
    data-slot="calendar"
    visibleDuration={{ months: props.numberOfMonths ?? DEFAULT_VISIBLE_MONTH_COUNT }}
  >
    <CalendarInner {...props} isRange />
  </AriaRangeCalendar>
)

const CalendarInner = ({
  buttonVariant = "ghost",
  captionLayout = "label",
  headerFormat,
  isRange = false,
  numberOfMonths = DEFAULT_VISIBLE_MONTH_COUNT,
  renderCell,
  showWeekNumber = false,
}: CalendarExtraProps & {
  isRange?: boolean | undefined
}) => (
  <div className="relative flex flex-col gap-4 md:flex-row">
    <header className="absolute inset-x-0 top-0 flex w-full items-center justify-between gap-1">
      <Button className="size-(--cell-size) p-0 select-none aria-disabled:opacity-50" slot="previous" variant={buttonVariant}>
        <ChevronLeftIcon className="cn-rtl-flip size-4" />
      </Button>
      <Button className="size-(--cell-size) p-0 select-none aria-disabled:opacity-50" slot="next" variant={buttonVariant}>
        <ChevronRightIcon className="cn-rtl-flip size-4" />
      </Button>
    </header>
    {Array.from({ length: numberOfMonths }, (_, monthIndex) => (
      <div className="flex w-full flex-col gap-4" key={monthIndex}>
        <div className="flex h-(--cell-size) w-full items-center justify-center gap-1 px-(--cell-size)">
          {captionLayout === "dropdown" && (
            <>
              <MonthDropdown format={headerFormat} />
              <YearDropdown format={headerFormat} />
            </>
          )}
          {captionLayout !== "dropdown" && (
            <CalendarHeading
              className="text-sm font-medium select-none"
              offset={{ months: monthIndex }}
              {...(headerFormat !== undefined && { format: headerFormat })}
            />
          )}
        </div>
        <CalendarGrid className="w-full border-collapse" offset={{ months: monthIndex }}>
          <AriaCalendarGridHeader>
            {(day) => (
              <CalendarHeaderCell className="rounded-md text-spec font-normal text-muted-foreground select-none">{day}</CalendarHeaderCell>
            )}
          </AriaCalendarGridHeader>
          <CalendarGridBody>
            {(date) => (
              <CalendarCell className={(renderProps) => cellVariants({ ...renderProps, showWeekNumber })} date={date}>
                {(renderProps) => (
                  <div
                    className={CALENDAR_DAY_BUTTON_CLASSNAME}
                    data-range-end={renderProps.isSelectionEnd && isRange}
                    data-range-middle={renderProps.isSelected && !renderProps.isSelectionStart && !renderProps.isSelectionEnd && isRange}
                    data-range-start={renderProps.isSelectionStart && isRange}
                    data-selected-single={renderProps.isSelected && !isRange}
                  >
                    {renderCell === undefined ? renderProps.defaultChildren : renderCell(renderProps)}
                  </div>
                )}
              </CalendarCell>
            )}
          </CalendarGridBody>
        </CalendarGrid>
      </div>
    ))}
  </div>
)

const MonthDropdown = ({ format }: Readonly<{ format?: HeaderFormat | undefined }>) => (
  <CalendarMonthPicker {...(format?.month !== undefined && { format: format.month })}>
    {(picker) => <CalendarPickerSelect {...picker} />}
  </CalendarMonthPicker>
)

const YearDropdown = ({ format }: Readonly<{ format?: HeaderFormat | undefined }>) => {
  const yearFormat = toYearFormat(format)

  return (
    <CalendarYearPicker {...(yearFormat !== undefined && { format: yearFormat })}>
      {(picker) => <CalendarPickerSelect {...picker} />}
    </CalendarYearPicker>
  )
}

export { Calendar, RangeCalendar }
