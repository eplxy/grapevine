import BackNavHeader from "@/components/app-navigation/back-nav-header"
import UserAvatar from "@/components/avatar/user-avatar"
import EditProfileDialog from "@/components/dialog/edit-profile-dialog"
import ProfileTabs from "@/components/profile/profile-tabs"
import { useAuthSessionQuery } from "@/hooks/queries/auth-queries"
import { userKeys } from "@/hooks/queries/query-keys"
import {
  type GetUserProfileResponseModel,
  useProfileQuery,
} from "@/hooks/queries/user-queries"
import { api } from "@/lib/api"
import {
  createFileRoute,
  Link,
  notFound,
  redirect,
} from "@tanstack/react-router"

export const Route = createFileRoute("/_app/profile/$userId")({
  component: RouteComponent,
  loader: async ({ context, params }) => {
    const userId = params.userId
    try {
      await context.queryClient.fetchQuery({
        queryKey: userKeys.profile(userId),
        queryFn: () =>
          api.url(`/users/${userId}`).get().json<GetUserProfileResponseModel>(),
        retry: false,
      })
    } catch (error) {
      const status =
        typeof error === "object" && error !== null && "status" in error
          ? error.status
          : undefined
      if (status === 404 || status === 400) {
        throw notFound()
      }
      throw error
    }
  },
  beforeLoad: ({ context }) => {
    if (!context.auth.isAuthenticated) {
      throw redirect({
        to: "/login",
        replace: true,
      })
    }
  },
  notFoundComponent: () => (
    <div className="flex min-h-svh flex-col items-center justify-center">
      <p>This user could not be found.</p>
      <Link to="/" className="hover:text-green-600">
        take me back home!
      </Link>
    </div>
  ),
})

function RouteComponent() {
  const { userId } = Route.useParams()

  const sessionQuery = useAuthSessionQuery()
  const profileQuery = useProfileQuery(userId)
  const profile = profileQuery.data
  const isOwner = sessionQuery.data?.user_id == userId

  const renderInfoSection = () => {
    return (
      <div className="flex flex-col gap-2 px-6 py-2">
        <h1 className="text-2xl font-semibold">
          {profileQuery.isSuccess && profileQuery.data?.name}
        </h1>
        {profile?.bio && <span>{profile.bio}</span>}
        {/*<div className="flex flex-row gap-8">
          <span className="text-sm text-muted-foreground">Posts</span>
          <span className="text-sm text-muted-foreground">Followers</span>
          <span className="text-sm text-muted-foreground">Following</span>
        </div>*/}
      </div>
    )
  }

  const renderBannerSection = () => {
    return (
      <div className="relative mb-20">
        <div className="h-48 w-full overflow-hidden bg-accent">
          {profile?.banner_image_url && (
            <img
              key={profile.banner_image_url}
              src={profile.banner_image_url}
              alt={`${profile.name}'s profile banner`}
              className="size-full object-cover"
            />
          )}
        </div>
        <UserAvatar
          key={profile?.profile_image_url ?? "profile-image-fallback"}
          username={profile?.name}
          src={profile?.profile_image_url ?? null}
          className="absolute bottom-0 left-4 h-36 w-36 translate-y-1/2 border-4 border-card"
        />
        {isOwner && !!profile && (
          <EditProfileDialog current={profile} userId={userId} />
        )}
      </div>
    )
  }

  return (
    <>
      <div className="min-h-screen w-full flex-col gap-2 bg-card md:max-w-150">
        <BackNavHeader text={profile?.name || "Profile"} />
        {renderBannerSection()}
        {renderInfoSection()}
        <ProfileTabs profile={profile} />
      </div>
      <aside className="sticky top-0 ml-8 hidden h-screen w-[320px] flex-col px-6 py-6 xl:flex"></aside>
    </>
  )
}
