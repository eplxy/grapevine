import BackNavHeader from "@/components/app-navigation/back-nav-header"
import CommentSection from "@/components/comment-section"
import FullPost from "@/components/full-post"
import { Separator } from "@/components/ui/separator"
import { useGetPost } from "@/hooks/queries/post-queries"
import { postKeys } from "@/hooks/queries/query-keys"
import { api } from "@/lib/api"
import type { FeedItemModel } from "@/models/models"
import { createFileRoute, notFound } from "@tanstack/react-router"

export const Route = createFileRoute("/_app/post/$postId")({
  component: RouteComponent,
  loader: async ({ context, params }) => {
    const postId = Number(params.postId)
    if (!Number.isSafeInteger(postId) || postId < 1) {
      throw notFound()
    }

    try {
      await context.queryClient.fetchQuery({
        queryKey: postKeys.getPost(postId),
        queryFn: () => api.url(`/posts/${postId}`).get().json<FeedItemModel>(),
        retry: false,
      })
    } catch (error) {
      const status =
        typeof error === "object" && error !== null && "status" in error
          ? error.status
          : undefined
      if (status === 404) {
        throw notFound()
      }
      throw error
    }
  },
  notFoundComponent: () => (
    <div className="flex min-h-svh flex-col items-center justify-center">
      <p>This post could not be found</p>
    </div>
  ),
})

function RouteComponent() {
  const { postId: postIdString } = Route.useParams()
  const postId = parseInt(postIdString, 10)
  const postQuery = useGetPost(postId)

  return (
    <>
      <main className="flex min-h-screen w-full flex-col gap-2 bg-card px-2 md:max-w-150">
        <BackNavHeader text={"Post"} />

        {postQuery.isSuccess && !!postQuery.data && (
          <div className="flex flex-col gap-4 p-4">
            <FullPost post={postQuery.data} />
            <Separator orientation="horizontal" />
            <CommentSection postId={postQuery.data.post_id} />
          </div>
        )}
      </main>
      <aside className="sticky top-0 ml-8 hidden h-screen w-[320px] flex-col px-6 py-6 xl:flex"></aside>
    </>
  )
}
