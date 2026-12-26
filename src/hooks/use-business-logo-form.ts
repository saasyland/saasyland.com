import { useForm, useSelector } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import {
  BUSINESS_LOGO_MAX_SIDE,
  BUSINESS_LOGO_QUALITY,
  BUSINESS_LOGO_STORED_TYPES,
  BUSINESS_PROFILE_QUERY_KEYS,
} from "~/src/modules/business-profile/business-profile.constants"
import { logoFormData } from "~/src/modules/business-profile/business-profile.logo"
import { businessProfileZodSchemas } from "~/src/modules/business-profile/business-profile.zod"
import { uploadBusinessLogoMutation } from "~/src/modules/business-profile/use-cases/upload-business-logo"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { attemptAsync } from "~/src/lib/errors/result"
import { encodeContainedImage } from "~/src/lib/files/image-encoding"

interface LogoValues {
  readonly file?: File
}

const NO_FILE: LogoValues = {}

const encodeLogo = (file: File) =>
  encodeContainedImage({
    fallbackType: BUSINESS_LOGO_STORED_TYPES.png,
    file,
    maxSide: BUSINESS_LOGO_MAX_SIDE,
    preferredType: BUSINESS_LOGO_STORED_TYPES.webp,
    quality: BUSINESS_LOGO_QUALITY,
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
      await queryClient.invalidateQueries({ queryKey: BUSINESS_PROFILE_QUERY_KEYS.ALL })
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
