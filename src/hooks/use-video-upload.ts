import { useSyncExternalStore } from "react"

import { MutationObserver, type MutationOptions, type QueryClient, useQueryClient } from "@tanstack/react-query"

import { COURSE_QUERY_KEYS } from "~/src/modules/course/course.constants"
import { courseEditorMutation } from "~/src/modules/course/course.utils"
import { cancelVideoUploadMutation } from "~/src/modules/video-upload/use-cases/cancel-video-upload"
import { completeVideoUploadMutation } from "~/src/modules/video-upload/use-cases/complete-video-upload"
import { startVideoUploadMutation } from "~/src/modules/video-upload/use-cases/start-video-upload"
import { uploadVideoPartMutation } from "~/src/modules/video-upload/use-cases/upload-video-part"
import {
  FIRST_PART_NUMBER,
  VIDEO_UPLOAD_CONCURRENCY,
  VIDEO_UPLOAD_PART_ATTEMPTS,
  VIDEO_UPLOAD_RETRY_DELAY_MS,
} from "~/src/modules/video-upload/video-upload.constants"
import { partFormData, uploadPartCount, uploadPartLength } from "~/src/modules/video-upload/video-upload.files"

import { attemptAsync } from "~/src/lib/errors/result"
import { wait } from "~/src/lib/time/duration"

export const LOCAL_UPLOAD_PHASE = {
  FAILED: "failed",
  UPLOADING: "uploading",
} as const

interface UploadProgress {
  readonly file: File
  readonly uploadId?: string
  readonly uploadedBytes: number
}

export type LocalVideoUpload =
  | (UploadProgress & { readonly error: Error; readonly phase: typeof LOCAL_UPLOAD_PHASE.FAILED })
  | (UploadProgress & { readonly phase: typeof LOCAL_UPLOAD_PHASE.UPLOADING })

interface PartPlan {
  readonly file: File
  readonly partBytes: number
  readonly queryClient: QueryClient
  readonly signal: AbortSignal
  readonly uploadId: string
}

const uploads = new Map<string, LocalVideoUpload>()
const controllers = new Map<string, AbortController>()
const listeners = new Set<() => void>()

const warnBeforeLeaving = (event: BeforeUnloadEvent): void => {
  event.preventDefault()
}

const isUploading = (): boolean => [...uploads.values()].some(({ phase }) => phase === LOCAL_UPLOAD_PHASE.UPLOADING)

const announce = (): void => {
  window.removeEventListener("beforeunload", warnBeforeLeaving)
  if (isUploading()) {
    window.addEventListener("beforeunload", warnBeforeLeaving)
  }

  for (const listener of listeners) {
    listener()
  }
}

const publish = ({ lessonId, upload }: { readonly lessonId: string; readonly upload: LocalVideoUpload }): void => {
  uploads.set(lessonId, upload)
  announce()
}

const forget = (lessonId: string): void => {
  uploads.delete(lessonId)
  announce()
}

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}

const run = <TData, TVariables>({
  options,
  queryClient,
  variables,
}: {
  readonly options: MutationOptions<TData, Error, TVariables>
  readonly queryClient: QueryClient
  readonly variables: TVariables
}) => new MutationObserver(queryClient, options).mutate(variables)

const sendPart = async ({
  attempt = FIRST_PART_NUMBER,
  partNumber,
  plan,
}: {
  readonly attempt?: number
  readonly partNumber: number
  readonly plan: PartPlan
}): Promise<void> => {
  plan.signal.throwIfAborted()
  const start = (partNumber - FIRST_PART_NUMBER) * plan.partBytes
  const part = plan.file.slice(start, start + uploadPartLength({ partBytes: plan.partBytes, partNumber, sizeBytes: plan.file.size }))

  const sent = await attemptAsync(() =>
    run({
      options: uploadVideoPartMutation,
      queryClient: plan.queryClient,
      variables: partFormData({ part, partNumber, uploadId: plan.uploadId }),
    }),
  )

  if (sent.ok) {
    return
  }

  if (attempt >= VIDEO_UPLOAD_PART_ATTEMPTS) {
    throw sent.error
  }

  await wait(VIDEO_UPLOAD_RETRY_DELAY_MS * attempt)
  await sendPart({ attempt: attempt + 1, partNumber, plan })
}

const sendParts = async (plan: PartPlan & { readonly lessonId: string; readonly queue: Iterator<number> }): Promise<void> => {
  const next = plan.queue.next()
  if (next.done === true) {
    return
  }

  const partNumber = next.value
  await sendPart({ partNumber, plan })

  const current = uploads.get(plan.lessonId)
  if (current) {
    const length = uploadPartLength({ partBytes: plan.partBytes, partNumber, sizeBytes: plan.file.size })
    publish({ lessonId: plan.lessonId, upload: { ...current, uploadedBytes: current.uploadedBytes + length } })
  }

  await sendParts(plan)
}

const transfer = async ({
  controller,
  file,
  lessonId,
  queryClient,
}: {
  readonly controller: AbortController
  readonly file: File
  readonly lessonId: string
  readonly queryClient: QueryClient
}): Promise<void> => {
  const started = await run({
    options: startVideoUploadMutation,
    queryClient,
    variables: {
      fileName: file.name,
      lastModified: file.lastModified,
      lessonId,
      sizeBytes: file.size,
    },
  })
  const plan = { file, partBytes: started.partBytes, queryClient, signal: controller.signal, uploadId: started.uploadId }
  const done = new Set<number>(started.parts)
  const queue = Array.from(
    { length: uploadPartCount({ partBytes: started.partBytes, sizeBytes: file.size }) },
    (_, index) => index + FIRST_PART_NUMBER,
  )
  const uploadedBytes = [...done].reduce(
    (total, partNumber) => total + uploadPartLength({ partBytes: started.partBytes, partNumber, sizeBytes: file.size }),
    0,
  )

  publish({ lessonId, upload: { file, phase: LOCAL_UPLOAD_PHASE.UPLOADING, uploadId: started.uploadId, uploadedBytes } })

  const pending = { ...plan, lessonId, queue: queue.filter((partNumber) => !done.has(partNumber)).values() }
  await Promise.all(
    Array.from({ length: VIDEO_UPLOAD_CONCURRENCY }, async () => {
      const sent = await attemptAsync(() => sendParts(pending))

      if (sent.ok) {
        return
      }

      controller.abort(sent.error)
    }),
  )
  controller.signal.throwIfAborted()
  await run({
    options: courseEditorMutation({ ...completeVideoUploadMutation, queryClient }),
    queryClient,
    variables: { uploadId: started.uploadId },
  })
}

export const uploadLessonVideo = async ({
  file,
  lessonId,
  queryClient,
}: {
  readonly file: File
  readonly lessonId: string
  readonly queryClient: QueryClient
}): Promise<void> => {
  controllers.get(lessonId)?.abort()
  const controller = new AbortController()
  controllers.set(lessonId, controller)
  publish({ lessonId, upload: { file, phase: LOCAL_UPLOAD_PHASE.UPLOADING, uploadedBytes: 0 } })

  const transferred = await attemptAsync(() => transfer({ controller, file, lessonId, queryClient }))

  if (transferred.ok) {
    forget(lessonId)
  }

  if (controllers.get(lessonId) === controller) {
    controllers.delete(lessonId)
    if (transferred.ok) {
      return
    }

    publish({
      lessonId,
      upload: { file, uploadedBytes: 0, ...uploads.get(lessonId), error: transferred.error, phase: LOCAL_UPLOAD_PHASE.FAILED },
    })
  }
}

const cancelLessonVideoUpload = async ({
  lessonId,
  queryClient,
  uploadId,
}: {
  readonly lessonId: string
  readonly queryClient: QueryClient
  readonly uploadId: string
}): Promise<void> => {
  controllers.get(lessonId)?.abort()
  controllers.delete(lessonId)
  forget(lessonId)

  if (uploadId !== "") {
    await run({ options: cancelVideoUploadMutation, queryClient, variables: { uploadId } })
  }

  await queryClient.invalidateQueries({ queryKey: COURSE_QUERY_KEYS.ALL })
}

export const useVideoUpload = (lessonId: string) => {
  const queryClient = useQueryClient()

  const read = (): LocalVideoUpload | undefined => uploads.get(lessonId)
  const upload = useSyncExternalStore(subscribe, read, read)

  return {
    cancel: (uploadId = "") => cancelLessonVideoUpload({ lessonId, queryClient, uploadId: upload?.uploadId ?? uploadId }),
    start: (file: File) => uploadLessonVideo({ file, lessonId, queryClient }),
    upload,
  }
}

export type VideoUpload = ReturnType<typeof useVideoUpload>
