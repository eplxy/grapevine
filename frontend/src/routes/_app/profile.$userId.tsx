import UserAvatar from "@/components/user-avatar"
import { useAuthSessionQuery } from "@/hooks/queries/auth-queries"
import { useProfileQuery } from "@/hooks/queries/user-queries"
import { createFileRoute, redirect } from "@tanstack/react-router"

export const Route = createFileRoute("/_app/profile/$userId")({
  component: RouteComponent,
  beforeLoad: ({ context }) => {
    if (!context.auth.isAuthenticated) {
      throw redirect({
        to: "/login",
        replace: true,
      })
    }
  },
})

function RouteComponent() {
  const { userId } = Route.useParams()

  const sessionQuery = useAuthSessionQuery()
  const profileQuery = useProfileQuery(userId)
  const isOwner = sessionQuery.data?.user_id === userId

  return (
    <>
      <div className="flex min-h-screen w-full flex-col gap-2 bg-card md:max-w-150">
        <div className="relative">
          <div className="h-48 w-full bg-accent"></div>

          <UserAvatar className="-top-16 left-4 h-36 w-36" />
        </div>

        <div className="flex flex-col gap-2 p-4">
          <h1 className="text-2xl font-semibold">
            {profileQuery.isSuccess && profileQuery.data?.name}
          </h1>
          <span className="text-sm text-muted-foreground">
            {sessionQuery.isSuccess && sessionQuery.data?.user_id === userId
              ? "This is you"
              : `User ID: ${userId}`}
          </span>
        </div>
      </div>
    </>
  )
}
