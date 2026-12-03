import ProfileTabs from "@/components/profile/profile-tabs"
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
  const profile = profileQuery.data
  const isOwner = sessionQuery.data?.user_id === userId

  const renderInfoSection = () => {
    return (
      <div className="flex flex-col gap-2 p-6">
        <h1 className="text-2xl font-semibold">
          {profileQuery.isSuccess && profileQuery.data?.name}
        </h1>
        {profile?.bio && <span>{profile?.bio || sampleBio}</span>}
        <div className="flex flex-row gap-8">
          <span className="text-sm text-muted-foreground">Posts</span>
          <span className="text-sm text-muted-foreground">Followers</span>
          <span className="text-sm text-muted-foreground">Following</span>
        </div>
      </div>
    )
  }

  const renderBannerSection = () => {
    return (
      <div className="relative mb-20">
        <div className="h-48 w-full bg-accent" />
        <UserAvatar className="absolute bottom-0 left-4 h-36 w-36 translate-y-1/2 border-4 border-card" />
      </div>
    )
  }

  return (
    <>
      <div className="min-h-screen w-full flex-col gap-2 bg-card md:max-w-150">
        {renderBannerSection()}
        {renderInfoSection()}
        <ProfileTabs profile={profile} />
      </div>
    </>
  )
}

const sampleBio = "hello this is my bio! super duper bio!"
