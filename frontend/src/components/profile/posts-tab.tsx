import { useUserPostsInfiniteQuery } from "@/hooks/queries/post-queries"
import { useEffect, useMemo, useRef } from "react"
import { Button } from "../ui/button"
import Post from "../dashboard/post"
import { Separator } from "../ui/separator"

export default function PostsTab(props: { userId: string }) {
  const postsQuery = useUserPostsInfiniteQuery(props.userId)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const {
    fetchNextPage,
    hasNextPage,
    isFetchNextPageError,
    isFetchingNextPage,
  } = postsQuery

  const posts = useMemo(() => {
    const seen = new Set<number>()
    return (
      postsQuery.data?.pages.flatMap((page) =>
        page.data.filter((post) => {
          if (seen.has(post.post_id)) return false
          seen.add(post.post_id)
          return true
        })
      ) ?? []
    )
  }, [postsQuery.data])

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel || !hasNextPage) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (
          entries[0]?.isIntersecting &&
          !isFetchingNextPage &&
          !isFetchNextPageError
        ) {
          void fetchNextPage()
        }
      },
      { rootMargin: "600px 0px" }
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [fetchNextPage, hasNextPage, isFetchNextPageError, isFetchingNextPage])

  if (postsQuery.isPending) {
    return (
      <div className="px-4 text-sm text-muted-foreground">Loading posts...</div>
    )
  }

  if (postsQuery.isError) {
    return (
      <div className="flex flex-col items-center gap-3 px-4 text-sm text-destructive">
        <span>Unable to load posts.</span>
        <Button variant="outline" onClick={() => void postsQuery.refetch()}>
          Try again
        </Button>
      </div>
    )
  }

  if (posts.length === 0) {
    return (
      <div className="py-8 text-center text-sm text-muted-foreground">
        This user has not posted anything yet.
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 py-4">
      {posts.map((post) => (
        <>
          <Post key={post.post_id} feedItem={post} variant="profile" />
          <Separator />
        </>
      ))}
      <div ref={sentinelRef} className="flex min-h-10 w-full justify-center">
        {isFetchingNextPage && (
          <span className="text-sm text-muted-foreground">Loading more...</span>
        )}
        {!hasNextPage && (
          <span className="text-sm text-muted-foreground">That's all!</span>
        )}
        {isFetchNextPageError && (
          <Button variant="outline" onClick={() => void fetchNextPage()}>
            Try loading more
          </Button>
        )}
      </div>
    </div>
  )
}
