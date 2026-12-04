import { getInitials } from "@/lib/utils/string-utils"
import Cropper, { type Area } from "react-easy-crop"
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentProps,
  type ReactNode,
} from "react"
import { CameraIcon } from "lucide-react"
import { Button } from "./ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog"

type UserAvatarProps = {
  username?: string
  userId?: string
  src?: string
  action?: ReactNode
} & ComponentProps<typeof Avatar>

export default function UserAvatar(props: UserAvatarProps) {
  const { action, ...avatarProps } = props
  const src =
    avatarProps.src ||
    `https://cdn.discordapp.com/avatars/283015837936254976/29a3fa5619333d6e13865d9eb1ec1a04.webp`

  // const src = ""
  const fallbackName = avatarProps.username || "?"
  const fallbackDisplay = getInitials(fallbackName)

  return (
    <Avatar {...avatarProps}>
      <AvatarImage src={src} />
      <AvatarFallback>{fallbackDisplay}</AvatarFallback>
      {action}
    </Avatar>
  )
}

type AvatarEditorProps = UserAvatarProps & {
  onChange?: (file: File) => void
}

export function AvatarEditor(props: AvatarEditorProps) {
  const { onChange, ...avatarProps } = props
  const inputRef = useRef<HTMLInputElement>(null)
  const [imageSrc, setImageSrc] = useState<string>()
  const [imageFile, setImageFile] = useState<File>()
  const [croppedImageSrc, setCroppedImageSrc] = useState<string>()
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null)
  const [isCropDialogOpen, setIsCropDialogOpen] = useState(false)
  const [isApplying, setIsApplying] = useState(false)
  const [selectionError, setSelectionError] = useState<string>()
  const [cropError, setCropError] = useState<string>()

  useObjectUrlCleanup(imageSrc)
  useObjectUrlCleanup(croppedImageSrc)

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return

    if (!file.type.startsWith("image/")) {
      setSelectionError("Choose an image file to continue.")
      return
    }

    setImageFile(file)
    setImageSrc(URL.createObjectURL(file))
    setCroppedAreaPixels(null)
    setCrop({ x: 0, y: 0 })
    setZoom(1)
    setCropError(undefined)
    setSelectionError(undefined)
    setIsCropDialogOpen(true)
  }

  const handleCropDialogOpenChange = (open: boolean) => {
    if (!open && isApplying) return

    setIsCropDialogOpen(open)
    if (!open) {
      setImageSrc(undefined)
      setImageFile(undefined)
      setCroppedAreaPixels(null)
      setCrop({ x: 0, y: 0 })
      setZoom(1)
      setCropError(undefined)
    }
  }

  const handleApplyCrop = async () => {
    if (!imageSrc || !imageFile || !croppedAreaPixels) return

    setIsApplying(true)
    setCropError(undefined)
    let croppedFile: File
    try {
      croppedFile = await createCroppedImage(
        imageSrc,
        croppedAreaPixels,
        imageFile.name
      )
    } catch (cropError) {
      console.error("Failed to crop avatar image:", cropError)
      setCropError("Could not crop this image. Please try another image.")
      setIsApplying(false)
      return
    }

    setCroppedImageSrc(URL.createObjectURL(croppedFile))
    setIsApplying(false)
    handleCropDialogOpenChange(false)
    onChange?.(croppedFile)
  }

  return (
    <>
      <UserAvatar
        {...avatarProps}
        src={croppedImageSrc ?? avatarProps.src}
        aria-label="Profile picture preview"
        action={
          <Button
            type="button"
            variant="secondary"
            size="icon-sm"
            aria-label="Change profile picture"
            title="Change profile picture"
            className="absolute right-0 bottom-0 z-10 rounded-full border-2 border-background shadow"
            onClick={() => inputRef.current?.click()}
          >
            <CameraIcon />
          </Button>
        }
      />

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />
      {selectionError && (
        <p role="alert" className="text-sm text-destructive">
          {selectionError}
        </p>
      )}

      <Dialog open={isCropDialogOpen} onOpenChange={handleCropDialogOpenChange}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Crop profile picture</DialogTitle>
            <DialogDescription>
              Drag the image to position it and adjust the zoom before saving.
            </DialogDescription>
          </DialogHeader>
          {imageSrc && (
            <>
              <div className="relative h-72 w-full overflow-hidden rounded-xl bg-muted">
                <Cropper
                  image={imageSrc}
                  crop={crop}
                  zoom={zoom}
                  aspect={1}
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onCropComplete={(_, areaPixels) =>
                    setCroppedAreaPixels(areaPixels)
                  }
                />
              </div>
              <label className="flex w-full items-center gap-3 text-sm">
                Zoom
                <input
                  aria-label="Zoom"
                  type="range"
                  min={1}
                  max={3}
                  step={0.1}
                  value={zoom}
                  onChange={(event) => setZoom(Number(event.target.value))}
                  className="flex-1"
                />
              </label>
            </>
          )}
          {cropError && (
            <p role="alert" className="text-sm text-destructive">
              {cropError}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleCropDialogOpenChange(false)}
              disabled={isApplying}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleApplyCrop}
              disabled={isApplying || !croppedAreaPixels}
            >
              {isApplying ? "Cropping..." : "Confirm crop"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function useObjectUrlCleanup(url?: string) {
  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [url])
}

function createCroppedImage(
  imageSrc: string,
  cropArea: Area,
  originalName: string
): Promise<File> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement("canvas")
      canvas.width = Math.round(cropArea.width)
      canvas.height = Math.round(cropArea.height)
      const context = canvas.getContext("2d")
      if (!context) {
        reject(new Error("Canvas is not available"))
        return
      }

      context.drawImage(
        image,
        cropArea.x,
        cropArea.y,
        cropArea.width,
        cropArea.height,
        0,
        0,
        canvas.width,
        canvas.height
      )
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error("Could not encode the cropped image"))
            return
          }

          const baseName = originalName.replace(/\.[^.]+$/, "") || "avatar"
          resolve(
            new File([blob], `${baseName}-avatar.jpg`, {
              type: "image/jpeg",
              lastModified: Date.now(),
            })
          )
        },
        "image/jpeg",
        0.92
      )
    }
    image.onerror = () => reject(new Error("Could not load the image"))
    image.src = imageSrc
  })
}
