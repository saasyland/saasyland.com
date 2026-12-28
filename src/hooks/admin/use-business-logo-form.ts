import { useForm, useSelector } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import { BUSINESS_PROFILE } from "~/src/modules/business-profile/business-profile.constants"
import { logoFormData } from "~/src/modules/business-profile/business-profile.utils"
import { businessProfileZodSchemas } from "~/src/modules/business-profile/business-profile.zod"
import { uploadBusinessLogoMutation } from "~/src/modules/business-profile/use-cases/upload-business-logo"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { attemptAsync } from "~/src/lib/errors/result"
import { encodeContainedImage } from "~/src/lib/files/image-encoding"

const NO_FILE: {
  readonly file?: File
} = {}

const encodeLogo = (file: File) =>
  encodeContainedImage({
    fallbackType: BUSINESS_PROFILE.LOGO.STORED_TYPES.png,
    file,
    maxSide: BUSINESS_PROFILE.LOGO.MAX_SIDE,
    preferredType: BUSINESS_PROFILE.LOGO.STORED_TYPES.webp,
    quality: BUSINESS_PROFILE.LOGO.QUALITY,
  })

export const useBusinessLogoForm = () => {
  const t = useTranslations("pages.admin.settings.logo")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const upload = useMutation({
    ...uploadBusinessLogoMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: BUSINESS_PROFILE.QUERY_KEYS.ALL })
      toast.success(t("uploaded"))
    },
  })

  const form = useForm({
    defaultValues: NO_FILE,
    listeners: { onBlur: validateOnBlur },

    onSubmit: async ({ formApi, value }) => {
      const { file } = businessProfileZodSchemas.businessLogoSource.parse(value)

      const image = await attemptAsync(() => encodeLogo(file))
      if (image.ok) {
        const uploaded = await attemptAsync(() => upload.mutateAsync(logoFormData(image.value)))
        if (uploaded.ok) {
          formApi.reset()
        }

        return
      }

      toast.error(t("unreadable"))
    },

    validators: { onChange: businessProfileZodSchemas.businessLogoSource },
  })

  const isUploading = useSelector(form.store, (state) => state.isSubmitting)

  return { form, isUploading }
}
