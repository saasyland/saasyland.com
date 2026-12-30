import { Profiler, type ProfilerOnRenderCallback, StrictMode } from "react"
import type { HydrationOptions } from "react-dom/client"
import { renderToString } from "react-dom/server"

import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { intersectionObserver, reportIntersectionAt } from "~/src/lib/testing/lib/intersection-observer"

import { Reveal } from "~/src/presentation/components/custom/landing-page/reveal"

beforeEach(() => {
  vi.stubGlobal("innerHeight", 800)
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(() => {
    throw new Error("Reveal must use observer entries instead of forcing layout")
  })
})

describe(Reveal, () => {
  it("keeps server-rendered content visible through hydration", () => {
    const content = <Reveal>Server content</Reveal>
    document.body.innerHTML = `<div data-testid="reveal-hydration-root">${renderToString(content)}</div>`
    const container = screen.getByTestId("reveal-hydration-root")

    expect(screen.getByText("Server content")).toBeVisible()
    expect(screen.getByText("Server content")).not.toHaveAttribute("data-reveal")

    const onRecoverableError = vi.fn<NonNullable<HydrationOptions["onRecoverableError"]>>()
    render(content, { container, hydrate: true, onRecoverableError })

    expect(screen.getByText("Server content")).toBeVisible()
    expect(screen.getByText("Server content")).not.toHaveAttribute("data-reveal")
    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(intersectionObserver.observe).toHaveBeenCalledExactlyOnceWith(screen.getByText("Server content"))
  })

  it.each([
    { distance: "0.75rem", duration: "560ms", variant: "block" },
    { distance: "1rem", duration: "700ms", variant: "heading" },
    { distance: "0rem", duration: "420ms", variant: "quiet" },
  ] as const)("reveals a below-fold $variant once with its original timing and distance", ({ distance, duration, variant }) => {
    render(
      <Reveal className="mt-14 [--rise-delay:160ms]" variant={variant}>
        Below-fold content
      </Reveal>,
    )
    const element = screen.getByText("Below-fold content")

    reportIntersectionAt({ isIntersecting: false, target: element, top: 1000 })

    expect(element).toHaveAttribute("data-reveal", "hidden")

    reportIntersectionAt({ isIntersecting: false, target: element, top: 900 })

    expect(element).toHaveAttribute("data-reveal", "hidden")
    expect(intersectionObserver.unobserve).not.toHaveBeenCalled()

    reportIntersectionAt({ isIntersecting: true, target: element, top: 600 })

    expect(element).toHaveAttribute("data-reveal", "revealed")
    expect(element).toHaveClass(
      "motion-safe:data-[reveal=hidden]:opacity-0",
      "motion-safe:data-[reveal=revealed]:animate-rise",
      `[--rise-duration:${duration}]`,
      `[--rise-distance:${distance}]`,
      "mt-14",
      "[--rise-delay:160ms]",
    )
    expect(element).not.toHaveClass("[--rise-delay:0ms]")
    expect(intersectionObserver.unobserve).toHaveBeenCalledExactlyOnceWith(element)

    reportIntersectionAt({ isIntersecting: false, target: element, top: 1000 })

    expect(element).toHaveAttribute("data-reveal", "revealed")
    expect(intersectionObserver.unobserve).toHaveBeenCalledOnce()
  })

  it("passes the caller's attributes to its element and starts at once unless the caller delays it", () => {
    render(
      <Reveal id="reveal-target" title="Reveal target">
        Attributed content
      </Reveal>,
    )

    const element = screen.getByText("Attributed content")

    expect(element).toHaveAttribute("id", "reveal-target")
    expect(element).toHaveAttribute("title", "Reveal target")
    expect(element).toHaveClass("[--rise-delay:0ms]")
  })

  it("stops observing unmounted content and ignores already queued entries", () => {
    const { unmount } = render(<Reveal>Unmounted content</Reveal>)
    const element = screen.getByText("Unmounted content")
    reportIntersectionAt({ isIntersecting: false, target: element, top: 1000 })

    unmount()
    reportIntersectionAt({ isIntersecting: true, target: element, top: 600 })

    expect(intersectionObserver.unobserve).toHaveBeenCalledExactlyOnceWith(element)
    expect(element).not.toHaveAttribute("data-reveal")
  })
})

describe("reveal lifecycle", () => {
  it("changes animation state without another React commit", () => {
    const onRender = vi.fn<ProfilerOnRenderCallback>()
    render(
      <Profiler id="reveal" onRender={onRender}>
        <Reveal>Observed content</Reveal>
      </Profiler>,
    )
    const element = screen.getByText("Observed content")

    reportIntersectionAt({ isIntersecting: false, target: element, top: 1000 })

    expect(element).toHaveAttribute("data-reveal", "hidden")

    reportIntersectionAt({ isIntersecting: true, target: element, top: 600 })

    expect(element).toHaveAttribute("data-reveal", "revealed")
    expect(onRender).toHaveBeenCalledOnce()
  })

  it("preserves observer state when the parent changes props and children", () => {
    const { rerender } = render(<Reveal>Original content</Reveal>)
    const element = screen.getByText("Original content")
    reportIntersectionAt({ isIntersecting: false, target: element, top: 1000 })

    rerender(
      <Reveal className="mt-14 [--rise-delay:160ms]" variant="heading">
        Updated content
      </Reveal>,
    )

    expect(screen.getByText("Updated content")).toBe(element)
    expect(element).toHaveAttribute("data-reveal", "hidden")
    expect(element).toHaveClass("mt-14", "[--rise-duration:700ms]", "[--rise-delay:160ms]")
    expect(intersectionObserver.observe).toHaveBeenCalledOnce()
    expect(intersectionObserver.unobserve).not.toHaveBeenCalled()

    reportIntersectionAt({ isIntersecting: true, target: element, top: 600 })
    rerender(<Reveal>Updated again</Reveal>)

    expect(element).toHaveAttribute("data-reveal", "revealed")
    expect(element).toHaveTextContent("Updated again")
    expect(intersectionObserver.observe).toHaveBeenCalledOnce()
    expect(intersectionObserver.unobserve).toHaveBeenCalledOnce()
  })

  it("supports Strict Mode ref cleanup and reattachment", () => {
    const { unmount } = render(
      <StrictMode>
        <Reveal>Strict content</Reveal>
      </StrictMode>,
    )
    const element = screen.getByText("Strict content")

    expect(intersectionObserver.observe).toHaveBeenCalledTimes(2)
    expect(intersectionObserver.unobserve).toHaveBeenCalledOnce()
    expect(element).not.toHaveAttribute("data-reveal")

    reportIntersectionAt({ isIntersecting: false, target: element, top: 1000 })

    expect(element).toHaveAttribute("data-reveal", "hidden")

    reportIntersectionAt({ isIntersecting: true, target: element, top: 600 })

    expect(element).toHaveAttribute("data-reveal", "revealed")

    unmount()
    reportIntersectionAt({ isIntersecting: true, target: element, top: 600 })

    expect(element).not.toHaveAttribute("data-reveal")
    expect(intersectionObserver.unobserve).toHaveBeenCalledTimes(3)
  })
})
