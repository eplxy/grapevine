// SAMPLE provided by Google AI Overview
export const productKeys = {
  all: ["products"] as const,
  lists: () => [...productKeys.all, "list"] as const,
  list: (filters: object) => [...productKeys.lists(), { filters }] as const,
  details: () => [...productKeys.all, "detail"] as const,
  detail: (id: string) => [...productKeys.details(), id] as const,
}

export const healthKeys = {
  ping: ["ping"] as const,
}

export const userKeys = {
  login: ["login"] as const,
  register: ["register"] as const,
  auth: ["auth"] as const,
  session: () => [...userKeys.auth, "session"] as const,
  logout: () => [...userKeys.auth, "logout"] as const,
  profile: (userId: string) => [...userKeys.auth, "profile", userId] as const,
  profilePicture: (userId: string) =>
    [...userKeys.profile(userId), "picture"] as const,
  updateProfile: (userId: string) =>
    [...userKeys.profile(userId), "update"] as const,
}

export const postKeys = {
  post: ["post"] as const,
  feed: ["feed"] as const,
  userPosts: ["user-posts"] as const,
  getFeed: () => postKeys.feed,
  getUserPosts: (userId: string) => [...postKeys.userPosts, userId] as const,
  getPost: (postId: number) => [postKeys.post, postId] as const,
  getComments: (postId: number) =>
    [...postKeys.post, postId, "comments"] as const,
  uploadNote: () => [...postKeys.post, "upload", "note"] as const,
  uploadReview: () => [...postKeys.post, "upload", "review"] as const,
  deletePost: (postId: number) => [...postKeys.post, "delete", postId] as const,
  likePost: (postId: number) => [...postKeys.post, "like", postId] as const,
  unlikePost: (postId: number) => [...postKeys.post, "unlike", postId] as const,
}

export const mediaKeys = {
  media: ["media"] as const,
  upload: (file: File) => [
    ...mediaKeys.media,
    "upload",
    file.name,
    file.type,
    file.lastModified,
  ],
}

export const locationKeys = {
  location: ["location"] as const,
  autocomplete: (query: string) => [
    ...locationKeys.location,
    "autocomplete",
    query,
  ],
  details: (placeID: string) => [...locationKeys.location, "details", placeID],
}
