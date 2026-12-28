import { renderToString } from "react-dom/server"

import { VideoPlayer } from "@videojs/react/video"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import type { Video } from "~/src/modules/video/video.types"

import { RecordingPlayer } from "~/src/presentation/components/custom/courses/recording-player"

const BASE = "/media/abc.0123/0195a2b4-6c8d-7e9f-8a0b-1c2d3e4f5a6b"

const PLAYBACK: Video["playback"] = {
  captions: [],
  poster: `${BASE}/poster.webp`,
  posterSmall: `${BASE}/poster-960.webp`,
  src: `${BASE}/master.m3u8`,
  storyboard: `${BASE}/storyboard.vtt`,
}

describe("RecordingPlayer on the server", () => {
  it("renders the poster without starting the stream", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch")

    const html = renderToString(
      <IntlProvider
        locale={I18N.SUPPORTED_LOCALE.EN_US}
        messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
        <VideoPlayer poster={PLAYBACK.poster} title="Module boundaries">
          <RecordingPlayer playback={PLAYBACK} sizes="100vw" title="Lesson" />
        </VideoPlayer>
      </IntlProvider>,
    )

    expect(html).toContain(`src="${PLAYBACK.poster}"`)
    expect(html).not.toContain(PLAYBACK.storyboard)
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})
