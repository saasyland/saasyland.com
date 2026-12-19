import type { JSX } from "react"

import type { CalendarMonthPickerAria } from "react-aria/useCalendar"

import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "~/src/presentation/components/shadcn/select"

export const CalendarPickerSelect = ({
  "aria-label": ariaLabel,
  items,
  onChange,
  value,
}: Readonly<CalendarMonthPickerAria>): JSX.Element => (
  <div className="relative">
    <Select value={Number(value)} onChange={onChange}>
      <SelectTrigger aria-label={ariaLabel}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="min-w-0">
        <SelectGroup>
          {items.map((item) => (
            <SelectItem key={item.id} id={item.id} textValue={item.formatted}>
              {item.formatted}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  </div>
)
