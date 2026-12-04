import { PostType, type FeedItemModel } from "@/models/models"
import { VIEWER_CLASSES } from "@/styles/styles"
import { generateHTML } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import clsx from "clsx"
import dayjs from "dayjs"
import relativeTime from "dayjs/plugin/relativeTime"
import { useMemo } from "react"
import { MediaCarousel } from "./dashboard/post"
import UserAvatar from "./avatar/user-avatar"
import StarRating from "./review/star-rating"

export interface FullPostProps {
  post: FeedItemModel
}
dayjs.extend(relativeTime)

export default function FullPost(props: FullPostProps) {
  const html = useMemo(() => {
    try {
      if (!props.post.content) return ""

      return generateHTML(props.post.content, [StarterKit])
    } catch (error) {
      console.error("Failed to parse note content", error)
      return `<p class='text-destructive'>Error loading content</p>`
    }
  }, [props.post.content])

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-row items-center gap-4">
        <UserAvatar username={props.post.author_name} userId={ props.post.author_id} />
        <div className="flex flex-col">
          <span className="text-sm font-semibold">
            {props.post.author_name}
          </span>
          <span
            className="text-xs text-muted-foreground"
            title={dayjs(props.post.created_at).format("MMMM D, YYYY, hh:mm")}
          >
            {dayjs(props.post.created_at).fromNow()}
          </span>
        </div>
      </div>
      {props.post.post_type === PostType.Review && (
        <ReviewHeader post={props.post} />
      )}
      <div
        className={clsx(VIEWER_CLASSES)}
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {props.post.media && props.post.media.length > 0 && (
        <MediaCarousel items={props.post.media} />
      )}
    </div>
  )
}

function ReviewHeader(props: { post: FeedItemModel }) {
  return (
    <div className="flex flex-row justify-between pb-2 items-start">
      <div className="flex flex-col items-start">
        <span className="text-left text-lg font-semibold">
          {props.post.location_name}
        </span>
        {props.post.rating && (
          <span className="text-sm text-muted-foreground">
            Rating: {props.post.rating}/5
          </span>
        )}
      </div>
      <StarRating rating={props.post.rating || 0} displayOnly size="md" hideLabel/>
    </div>
  )
}
