import Post from "../dashboard/post"

export default function PostsTab(props: { userId: string }) {
  const posts = []

  return (
    <>
      {posts.map((post) => (
        <Post feedItem={post} />
      ))}
    </>
  )
}
