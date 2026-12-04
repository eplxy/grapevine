import type { GetUserProfileResponseModel } from "@/hooks/queries/user-queries"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs"
import PostsTab from "./posts-tab"

export type ProfileTabsProps = {
  profile: GetUserProfileResponseModel | undefined
}

export const ProfileTabsType = {
  POSTS: "Posts",
  GALLERY: "Gallery",
} as const

type ProfileTabsType = keyof typeof ProfileTabsType

export default function ProfileTabs(props: ProfileTabsProps) {
  return (
    <Tabs defaultValue={ProfileTabsType.POSTS} className="w-full">
      <TabsList
        className="min-h-10 w-full rounded-none bg-transparent"
        variant={"line"}
      >
        {Object.values(ProfileTabsType).map((v) => (
          <TabsTrigger value={v}>{v}</TabsTrigger>
        ))}
      </TabsList>
      {props.profile && (
        <>
          <TabsContent value={ProfileTabsType.POSTS}>
            <PostsTab userId={String(props.profile.id)} />
          </TabsContent>
          <TabsContent value={ProfileTabsType.GALLERY}>
            <div className="flex w-full justify-center py-8">
              <span className="text-muted-foreground">coming soon (?)</span>
            </div>
          </TabsContent>
        </>
      )}
    </Tabs>
  )
}
