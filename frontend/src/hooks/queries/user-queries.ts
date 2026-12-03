import { api } from "@/lib/api"
import { setAccessToken } from "@/lib/api"
import { useMutation, useQuery } from "@tanstack/react-query"
import { queryClient } from "@/router"
import { userKeys } from "./query-keys"
import { toast } from "react-toastify"
import { getErrorMessage } from "@/lib/utils/error-utils"
import { useNavigate } from "@tanstack/react-router"

export interface PostLoginRequestModel {
  name: string
  password: string
}

export interface PostLoginResponseModel {
  access_token: string
  user_id: string
}

export interface PostRegisterRequestModel {
  name: string
  password: string
}

export interface PostRegisterResponseModel {
  user_id: string
  message: string
}

export interface GetUserProfileResponseModel {
  user_id: string
  name: string
  updated_at: string
  bio: string
  profile_image_url: string
  banner_image_url: string
}

export const useLoginMutation = () => {
  return useMutation({
    mutationKey: userKeys.login,
    mutationFn: async (body: PostLoginRequestModel) => {
      try {
        return await api
          .url("/auth/login")
          .post(body)
          .json<PostLoginResponseModel>()
      } catch (err) {
        throw new Error(getErrorMessage(err), { cause: err })
      }
    },
    onSuccess: ({ access_token }) => {
      setAccessToken(access_token)
      queryClient.invalidateQueries({ queryKey: userKeys.session() })
    },
  })
}

export const useRegisterMutation = () => {
  const navigate = useNavigate()

  return useMutation({
    mutationKey: userKeys.register,
    mutationFn: async (body: PostRegisterRequestModel) => {
      try {
        return await api
          .url("/auth/register")
          .post(body)
          .json<PostRegisterResponseModel>()
      } catch (err) {
        throw new Error(getErrorMessage(err), { cause: err })
      }
    },
    onSuccess: () => {
      toast.success(
        "Registered successfully! Redirecting to login page shortly."
      )
      setTimeout(() => {
        navigate({ to: "/login" })
      }, 3000)
    },
  })
}

export const useProfileQuery = (userId: string) => {
  return useQuery({
    queryKey: userKeys.profile(userId),
    queryFn: async () => {
      try {
        return await api
          .url(`/users/${userId}`)
          .get()
          .json<GetUserProfileResponseModel>()
      } catch (err) {
        throw new Error(getErrorMessage(err), { cause: err })
      }
    },
  })
}
