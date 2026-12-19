import { useForm, useSelector } from "@tanstack/react-form"
import { noop, useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import { BUSINESS_PROFILE_QUERY_KEYS } from "~/src/modules/business-profile/business-profile.constants"
import {
  BUSINESS_LOGO_MAX_SIDE,
  BUSINESS_LOGO_QUALITY,
  BUSINESS_LOGO_STORED_TYPES,
  logoFormData,
} from "~/src/modules/business-profile/business-profile.logo"
import { businessProfileZodSchemas } from "~/src/modules/business-profile/business-profile.zod"
import { removeBusinessLogoMutation } from "~/src/modules/business-profile/use-cases/remove-business-logo"
import { uploadBusinessLogoMutation } from "~/src/modules/business-profile/use-cases/upload-business-logo"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { encodeContainedImage } from "~/src/lib/image-encoding"

interface LogoValues {
  readonly file: File | undefined
}

const NO_FILE: LogoValues = { file: undefined }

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

  const onError = (error: Error): void => {
    toast.error(errorMessage(error))
  }
  const refresh = async (message: "removed" | "uploaded"): Promise<void> => {
    await queryClient.invalidateQueries({ queryKey: BUSINESS_PROFILE_QUERY_KEYS.ALL })
    toast.success(t(message))
  }
  const upload = useMutation({ ...uploadBusinessLogoMutation, onError, onSuccess: () => refresh("uploaded") })
  const remove = useMutation({ ...removeBusinessLogoMutation, onError, onSuccess: () => refresh("removed") })

  const form = useForm({
    defaultValues: NO_FILE,
    listeners: { onBlur: validateOnBlur },

    onSubmit: async ({ formApi, value }) => {
      const { file } = businessProfileZodSchemas.businessLogoSource.parse(value)

      const image = await encodeLogo(file).catch(noop)
      if (image === undefined) {
        toast.error(t("unreadable"))

        return
      }

      try {
        await upload.mutateAsync(logoFormData(image))
      } catch {
        return
      }

      formApi.reset()
    },

    validators: { onChange: businessProfileZodSchemas.businessLogoSource },
  })

  const isUploading = useSelector(form.store, (state) => state.isSubmitting)

  return { form, isUploading, remove }
}
