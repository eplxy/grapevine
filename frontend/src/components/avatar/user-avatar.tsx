import { getInitials } from "@/lib/utils/string-utils"
import { Link } from "@tanstack/react-router"
import { type ComponentProps, type ReactNode } from "react"
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar"
import { useProfilePictureQuery } from "@/hooks/queries/user-queries"
import { User } from "lucide-react"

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
      return avatarQuery.data?.profile_image_url || undefined
    }

    return avatarProps.src === null ? undefined : avatarProps.src
  }

  const fallbackDisplay: ReactNode = avatarProps.username ? (
    getInitials(avatarProps.username)
  ) : (
    <User />
  )

  const avatar = (
    <Avatar {...avatarProps}>
      {src && <AvatarImage src={src()} />}
      <AvatarFallback>{fallbackDisplay}</AvatarFallback>
      {action}
    </Avatar>
  )

  if (!props.userId || action) return avatar

  return (
    <Link
      to="/profile/$userId"
      params={{ userId: props.userId }}
      aria-label={
        avatarProps.username
          ? `View ${avatarProps.username}'s profile`
          : "View user profile"
      }
      className="inline-flex"
    >
      {avatar}
    </Link>
  )
}
