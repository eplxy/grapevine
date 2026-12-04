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
import { cn } from "@/lib/utils"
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
  src?: string | null
  action?: ReactNode
} & ComponentProps<typeof Avatar>

export default function UserAvatar(props: UserAvatarProps) {
  const { action, ...avatarProps } = props
  const src =
    avatarProps.src === null
      ? undefined
      : avatarProps.src ||
        `https://cdn.discordapp.com/avatars/283015837936254976/29a3fa5619333d6e13865d9eb1ec1a04.webp`

  const fallbackName = avatarProps.username || "?"
  const fallbackDisplay = getInitials(fallbackName)

  return (
    <Avatar {...avatarProps}>
      {src && <AvatarImage src={src} />}
      <AvatarFallback>{fallbackDisplay}</AvatarFallback>
      {action}
    </Avatar>
  )
}

type AvatarEditorProps = Omit<UserAvatarProps, "action" | "onChange"> & {
  onChange: (file: File) => void
}

export function AvatarEditor(props: AvatarEditorProps) {
  const { onChange, ...avatarProps } = props

  return (
    <CroppedImagePicker
      aspect={1}
      outputWidth={512}
      fileName="profile.jpg"
      label="profile picture"
      onChange={onChange}
      renderTrigger={(changeImageButton) => (
        <UserAvatar
          {...avatarProps}
          aria-label="Profile picture preview"
          action={changeImageButton}
        />
      )}
    />
  )
}

type BannerEditorProps = {
  src?: string | null
  onChange: (file: File) => void
  className?: string
}

export function BannerEditor({ src, onChange, className }: BannerEditorProps) {
  return (
    <CroppedImagePicker
      aspect={3}
      outputWidth={1500}
      fileName="banner.jpg"
      label="profile banner"
      onChange={onChange}
      renderTrigger={(changeImageButton) => (
        <div
          className={cn(
            "relative h-40 w-full overflow-hidden rounded-lg bg-accent",
            className
          )}
        >
          {src && (
            <img
              src={src}
              alt="Profile banner preview"
              className="absolute inset-0 size-full object-cover"
            />
          )}
          {changeImageButton}
        </div>
      )}
    />
  )
}

type CroppedImagePickerProps = {
  aspect: number
  outputWidth: number
  fileName: string
  label: string
  onChange: (file: File) => void
  renderTrigger: (changeImageButton: ReactNode) => ReactNode
}

function CroppedImagePicker({
  aspect,
  outputWidth,
  fileName,
  label,
  onChange,
  renderTrigger,
}: CroppedImagePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [imageSrc, setImageSrc] = useState<string>()
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isApplying, setIsApplying] = useState(false)
  const [error, setError] = useState<string>()

  useObjectUrlCleanup(imageSrc)

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return

    if (!file.type.startsWith("image/")) {
      setError("Choose an image file to continue.")
      return
    }

    setImageSrc(URL.createObjectURL(file))
    setCroppedAreaPixels(null)
    setCrop({ x: 0, y: 0 })
    setZoom(1)
    setError(undefined)
    setIsDialogOpen(true)
  }

  const handleDialogOpenChange = (open: boolean) => {
    if (!open && isApplying) return
    setIsDialogOpen(open)
    if (!open) {
      setImageSrc(undefined)
      setCroppedAreaPixels(null)
      setCrop({ x: 0, y: 0 })
      setZoom(1)
      setError(undefined)
    }
  }

  const handleConfirm = async () => {
    if (!imageSrc || !croppedAreaPixels) return

    setIsApplying(true)
    setError(undefined)
    let croppedFile: File
    try {
      croppedFile = await createCroppedImage(
        imageSrc,
        croppedAreaPixels,
        fileName,
        outputWidth,
        Math.round(outputWidth / aspect)
      )
    } catch (cropError) {
      console.error("Failed to crop profile image:", cropError)
      setError("Could not crop this image. Please try another image.")
      setIsApplying(false)
      return
    }

    if (croppedFile.size > 5 * 1024 * 1024) {
      setError("The cropped image must be no larger than 5 MB.")
      setIsApplying(false)
      return
    }

    setIsApplying(false)
    handleDialogOpenChange(false)
    onChange(croppedFile)
  }

  const changeImageButton = (
    <Button
      type="button"
      variant="secondary"
      size="icon-sm"
      aria-label={`Change ${label}`}
      title={`Change ${label}`}
      className="absolute right-2 bottom-2 z-10 rounded-full border-2 border-background shadow"
      onClick={() => inputRef.current?.click()}
    >
      <CameraIcon />
    </Button>
  )

  return (
    <>
      {renderTrigger(changeImageButton)}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />
      {error && !isDialogOpen && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Dialog open={isDialogOpen} onOpenChange={handleDialogOpenChange}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Crop {label}</DialogTitle>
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
                  aspect={aspect}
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
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleDialogOpenChange(false)}
              disabled={isApplying}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleConfirm}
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
  fileName: string,
  outputWidth: number,
  outputHeight: number
): Promise<File> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement("canvas")
      canvas.width = outputWidth
      canvas.height = outputHeight
      const context = canvas.getContext("2d")
      if (!context) {
        reject(new Error("Canvas is not available"))
        return
      }

      context.fillStyle = "#fff"
      context.fillRect(0, 0, outputWidth, outputHeight)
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

          resolve(
            new File([blob], fileName, {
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
