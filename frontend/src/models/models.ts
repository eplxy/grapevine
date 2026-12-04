import type { JSONContent } from "@tiptap/react"

export interface FeedItemModel {
  post_id: number
  post_type: PostType
  content?: JSONContent
  text_content?: string
  created_at: string
  author_id: string
  author_name: string
  rating?: number
  location_id?: number
  location_name?: string
  location_address?: string
  comment_count: number
  like_count: number
  is_liked_by_me: boolean

  media?: MediaItem[]
}

export interface CommentModel {
  id: number
  created_at: string
  post_id: number
  user_id: number
  author_name: string
  content: string
  parent_id: number
}

export interface MediaItem {
  url: string
  media_type: string
  display_order: number
}

export const PostType = {
  Note: "note",
  Review: "review",
} as const

export type PostType = (typeof PostType)[keyof typeof PostType]

export interface LocationAutocompleteSuggestion {
  place_id: string
  name: string
  address: string
  lat?: number
  lng?: number
  types?: string[]
  matches?: {
    start_offset: number
    end_offset: number
  }[]
}

export interface LocationDetails {
  place_id: string
  name: string
  address: string
  lat: number
  lng: number
  types?: string[]
}

export interface UserProfileModel {
  bio: string | null
  profile_image_url: string | null
  banner_image_url: string | null
}
