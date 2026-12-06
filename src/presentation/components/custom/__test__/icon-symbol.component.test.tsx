import { render } from "@testing-library/react"
import { Hourglass } from "lucide-react"
import { expect, it } from "vite-plus/test"

import { IconSymbol, IconUse } from "~/src/presentation/components/custom/icon-symbol"

const ICON_ID = "coming-mark"
const REPEATS = 3

it("draws the icon once and has every other copy point at that drawing", () => {
  const { container } = render(
    <>
      <IconSymbol className="size-2.5" icon={Hourglass} id={ICON_ID} />
      {Array.from({ length: REPEATS }, (_, index) => (
        <IconUse className="size-2.5" id={ICON_ID} key={index} />
      ))}
    </>,
  )
  const { container: alone } = render(<Hourglass />)

  expect(container.querySelectorAll(`symbol#${ICON_ID}`)).toHaveLength(1)
  expect(container.querySelectorAll(`use[href="#${ICON_ID}"]`)).toHaveLength(REPEATS + 1)
  expect(container.querySelectorAll("path")).toHaveLength(alone.querySelectorAll("path").length)
  expect(Array.from(container.querySelectorAll(":scope > svg"), (svg) => svg.getAttribute("aria-hidden"))).toStrictEqual(
    Array.from({ length: REPEATS + 1 }, () => "true"),
  )
})
