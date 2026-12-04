import { useRouter } from "@tanstack/react-router"
import { Button } from "../ui/button"
import { ArrowLeft } from "lucide-react"
import { Separator } from "../ui/separator"

export default function BackNavHeader(props: { text: string }) {
  const router = useRouter()

  return (
    <>
      <div className="sticky top-0 z-10 flex flex-row items-center gap-4 bg-card p-2 pt-4">
        <Button
          variant="ghost"
          size="icon-lg"
          onClick={() => router.history.back()}
          className="cursor-pointer"
        >
          <ArrowLeft />
        </Button>
        <h1 className="text-lg font-semibold">{props.text}</h1>
      </div>
      <Separator orientation="horizontal" />
    </>
  )
}
