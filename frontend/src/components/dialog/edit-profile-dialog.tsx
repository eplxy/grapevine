import { getErrorMessage } from "@/lib/utils/error-utils"
import type { GetUserProfileResponseModel } from "@/hooks/queries/user-queries"
import { useProfileUpdateMutation } from "@/hooks/queries/user-queries"
import { Button, buttonVariants } from "../ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog"
import { Field } from "../ui/field"
import { Label } from "../ui/label"
import { Textarea } from "../ui/textarea"
import { AvatarEditor, BannerEditor } from "../user-avatar"
import { cn } from "cn"
import { useEffect, useRef, useState, type FormEvent } from "react"

export type EditProfileDialogProps = {
  current: GetUserProfileResponseModel
}

export default function EditProfileDialog(props: EditProfileDialogProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [bio, setBio] = useState(props.current.bio ?? "")
  const [bioChanged, setBioChanged] = useState(false)
  const [profileImageFile, setProfileImageFile] = useState<File>()
  const [profileImageCleared, setProfileImageCleared] = useState(false)
  const [profileImagePreview, setProfileImagePreview] = useState<string>()
  const profileImagePreviewRef = useRef<string | undefined>(undefined)
  const [bannerImageFile, setBannerImageFile] = useState<File>()
  const [bannerImageCleared, setBannerImageCleared] = useState(false)
  const [bannerImagePreview, setBannerImagePreview] = useState<string>()
  const bannerImagePreviewRef = useRef<string | undefined>(undefined)
  const profileUpdateMutation = useProfileUpdateMutation(
    String(props.current.id)
  )

  const clearProfileImagePreview = () => {
    if (profileImagePreviewRef.current) {
      URL.revokeObjectURL(profileImagePreviewRef.current)
      profileImagePreviewRef.current = undefined
    }
    setProfileImagePreview(undefined)
  }

  const clearBannerImagePreview = () => {
    if (bannerImagePreviewRef.current) {
      URL.revokeObjectURL(bannerImagePreviewRef.current)
      bannerImagePreviewRef.current = undefined
    }
    setBannerImagePreview(undefined)
  }

  const stageProfileImage = (file: File) => {
    clearProfileImagePreview()
    const url = URL.createObjectURL(file)
    profileImagePreviewRef.current = url
    setProfileImagePreview(url)
    setProfileImageFile(file)
    setProfileImageCleared(false)
  }

  const stageBannerImage = (file: File) => {
    clearBannerImagePreview()
    const url = URL.createObjectURL(file)
    bannerImagePreviewRef.current = url
    setBannerImagePreview(url)
    setBannerImageFile(file)
    setBannerImageCleared(false)
  }

  const resetDraft = () => {
    setBio(props.current.bio ?? "")
    setBioChanged(false)
    clearProfileImagePreview()
    setProfileImageFile(undefined)
    setProfileImageCleared(false)
    clearBannerImagePreview()
    setBannerImageFile(undefined)
    setBannerImageCleared(false)
    profileUpdateMutation.reset()
  }

  useEffect(() => {
    return () => {
      if (profileImagePreviewRef.current) {
        URL.revokeObjectURL(profileImagePreviewRef.current)
      }
      if (bannerImagePreviewRef.current) {
        URL.revokeObjectURL(bannerImagePreviewRef.current)
      }
    }
  }, [])

  const handleOpenChange = (open: boolean) => {
    if (!open && profileUpdateMutation.isPending) return
    resetDraft()
    setIsOpen(open)
  }

  const hasChanges =
    bioChanged ||
    profileImageFile !== undefined ||
    profileImageCleared ||
    bannerImageFile !== undefined ||
    bannerImageCleared

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const changes: {
      bio?: string | null
      profile_image_url?: null
      banner_image_url?: null
    } = {}
    if (bioChanged) changes.bio = bio.trim() ? bio : null
    if (profileImageCleared && !profileImageFile) {
      changes.profile_image_url = null
    }
    if (bannerImageCleared && !bannerImageFile) {
      changes.banner_image_url = null
    }

    const formData = new FormData()
    formData.append("changes", JSON.stringify(changes))
    if (profileImageFile) {
      formData.append("profile_image", profileImageFile, profileImageFile.name)
    }
    if (bannerImageFile) {
      formData.append("banner_image", bannerImageFile, bannerImageFile.name)
    }

    profileUpdateMutation.mutate(formData, {
      onSuccess: (profile) => {
        setBio(profile.bio ?? "")
        setBioChanged(false)
        clearProfileImagePreview()
        setProfileImageFile(undefined)
        setProfileImageCleared(false)
        clearBannerImagePreview()
        setBannerImageFile(undefined)
        setBannerImageCleared(false)
        setIsOpen(false)
      },
    })
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger
        className={cn(
          "absolute right-4 bottom-0 translate-y-12",
          buttonVariants({ variant: "outline", size: "lg" })
        )}
      >
        Edit profile
      </DialogTrigger>
      <DialogContent
        className={cn(
          "h-dvh min-w-full overflow-y-auto rounded-none p-0",
          "lg:h-auto lg:max-h-[70vh] lg:min-h-80 lg:min-w-xl lg:rounded-lg"
        )}
      >
        <DialogHeader className="px-6 pt-6">
          <DialogTitle>Edit profile</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          <section className="px-6">
            <div className="relative mb-4">
              <BannerEditor
                src={
                  bannerImageCleared
                    ? null
                    : (bannerImagePreview ?? props.current.banner_image_url)
                }
                onChange={stageBannerImage}
                className="h-48"
              />
              <AvatarEditor
                username={props.current.name}
                src={
                  profileImageCleared
                    ? null
                    : (profileImagePreview ?? props.current.profile_image_url)
                }
                onChange={stageProfileImage}
                className="absolute bottom-0 left-4 h-32 w-32 translate-y-1/2 border-4 border-card"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={
                  profileImageCleared ||
                  (!profileImageFile && !props.current.profile_image_url)
                }
                onClick={() => {
                  clearProfileImagePreview()
                  setProfileImageFile(undefined)
                  setProfileImageCleared(true)
                }}
              >
                Clear profile picture
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={
                  bannerImageCleared ||
                  (!bannerImageFile && !props.current.banner_image_url)
                }
                onClick={() => {
                  clearBannerImagePreview()
                  setBannerImageFile(undefined)
                  setBannerImageCleared(true)
                }}
              >
                Clear banner
              </Button>
            </div>
          </section>
          <div className="px-6 py-2">
            <Field>
              <Label htmlFor="bio">Bio</Label>
              <Textarea
                onChange={(event) => {
                  setBio(event.target.value)
                  setBioChanged(true)
                }}
                id="bio"
                value={bio}
              />
            </Field>
          </div>
          {profileUpdateMutation.isError && (
            <p role="alert" className="px-6 text-sm text-destructive">
              {getErrorMessage(profileUpdateMutation.error)}
            </p>
          )}
          <DialogFooter className="gap-8 px-6 pb-6">
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                disabled={profileUpdateMutation.isPending}
              >
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              disabled={!hasChanges || profileUpdateMutation.isPending}
            >
              {profileUpdateMutation.isPending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
