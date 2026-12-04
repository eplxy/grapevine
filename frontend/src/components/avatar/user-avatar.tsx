import { getInitials } from "@/lib/utils/string-utils"
import { type ComponentProps, type ReactNode } from "react"
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar"
import { useProfilePictureQuery } from "@/hooks/queries/user-queries"

export type UserAvatarProps = {
  username?: string
  userId?: string
  src?: string | null
  action?: ReactNode
} & ComponentProps<typeof Avatar>

export default function UserAvatar(props: UserAvatarProps) {
  const { action, ...avatarProps } = props

  const avatarQuery = useProfilePictureQuery(props.userId || "")

  const src = () => {
    if (!props.src && !!props.userId) {
      return avatarQuery.data?.profile_image_url
    }

    return avatarProps.src === null ? undefined : avatarProps.src
  }

  const fallbackName = avatarProps.username || "?"
  const fallbackDisplay = getInitials(fallbackName)

  return (
    <Avatar {...avatarProps}>
      {src && <AvatarImage src={src()} />}
      <AvatarFallback>{fallbackDisplay}</AvatarFallback>
      {action}
    </Avatar>
  )
}
