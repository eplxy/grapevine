import type { UserProfileModel } from "@/models/models"
import clsx from "clsx"
import { cn } from "cn"
import { Button, buttonVariants } from "../ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTrigger,
} from "../ui/dialog"
import { Field } from "../ui/field"
import { Label } from "../ui/label"
import { Textarea } from "../ui/textarea"
import { AvatarEditor } from "../user-avatar"
import { useState } from "react"

export type EditProfileDialogProps = {
  current: UserProfileModel
}

export default function EditProfileDialog(props: EditProfileDialogProps) {
  const [modified, setModified] = useState<UserProfileModel>(props.current)

  const renderPictureSection = () => {
    return (
      <div className="relative mb-12">
        <div className="min-h-48 w-full bg-white">
          <AvatarEditor
            src={modified.profile_image_url}
            className="absolute bottom-0 left-4 h-32 w-32 translate-y-1/2 border-4 border-card"
          />
        </div>
      </div>
    )
  }

  return (
    <Dialog>
      <DialogTrigger
        className={cn(
          "absolute right-4 bottom-0 translate-y-12",
          buttonVariants({ variant: "outline", size: "lg" })
        )}
      >
        Edit profile
      </DialogTrigger>
      <DialogContent
        className={clsx(
          "h-dvh min-w-full rounded-none p-0",
          "lg:h-auto lg:max-h-[70vh] lg:min-h-80 lg:min-w-xl lg:rounded-lg"
        )}
      >
        <DialogHeader className="px-6 pt-6">
          <span className="text-lg">Edit profile</span>
        </DialogHeader>
        {renderPictureSection()}
        <div className="p-6">
          <Field>
            <Label htmlFor="bio">Bio</Label>
            <Textarea
              onChange={(ev) =>
                setModified({ ...modified, bio: ev.target.value })
              }
              id="bio"
              value={modified.bio}
            />
          </Field>
        </div>
        <DialogFooter className="gap-8 px-6 pb-6">
          <DialogClose>Cancel</DialogClose>
          <Button>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
