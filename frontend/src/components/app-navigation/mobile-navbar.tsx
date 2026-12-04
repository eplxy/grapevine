import { Link } from "@tanstack/react-router"
import { Menu, Pencil } from "lucide-react"
import { useAuthSessionQuery } from "@/hooks/queries/auth-queries"
import NewPostButton from "../buttons/new-post-button"
import LoginDialog from "../dialog/login-dialog"
import { Button } from "../ui/button"
import { NavigationMapping, type NavMapItemModel } from "./app-sidebar"
import { DashboardSettingsPopover } from "./dash-settings-popover"

export function MobileBottomNav() {
  const sessionQuery = useAuthSessionQuery()

  return (
    <nav className="z-50 flex min-h-16 items-center justify-around border-t bg-background px-4 pb-[env(safe-area-inset-bottom)] md:hidden">
      <NavButton item={NavigationMapping[0]} />
      <NavButton item={NavigationMapping[1]} />
      <NewPostButton popoverSide="top">
        <Button className="h-12 w-14" size="lg" variant={"secondary"} asChild>
          <Pencil className="w-14" />
        </Button>
      </NewPostButton>
      <NavButton
        item={NavigationMapping[2]}
        isAuthenticated={sessionQuery.data?.authenticated === true}
        userId={
          sessionQuery.data?.authenticated
            ? sessionQuery.data.user_id
            : undefined
        }
      />
      <DashboardSettingsPopover
        triggerComponent={
          <Button
            variant={"ghost"}
            size={"icon-lg"}
            asChild
            className="p-1 text-muted-foreground"
          >
            <Menu />
          </Button>
        }
        side="top"
      />
    </nav>
  )
}

function NavButton(props: {
  item: NavMapItemModel
  isAuthenticated?: boolean
  userId?: string
}) {
  if (props.item.needsAuth && !props.isAuthenticated) {
    return (
      <LoginDialog
        triggerComponent={
          <Button
            variant="ghost"
            size="icon-lg"
            aria-label={props.item.title}
            className="p-2 text-muted-foreground"
          >
            {props.item.icon}
          </Button>
        }
      />
    )
  }

  if (props.item.route === "/profile/$userId") {
    return (
      <Link
        to="/profile/$userId"
        params={{ userId: props.userId || "" }}
        activeProps={{ className: "text-primary" }}
        inactiveProps={{ className: "text-muted-foreground" }}
        className="p-2"
      >
        {props.item.icon}
      </Link>
    )
  }

  return (
    <Link
      key={props.item.title}
      to={props.item.route}
      activeProps={{ className: "text-primary" }}
      inactiveProps={{ className: "text-muted-foreground" }}
      className="p-2"
    >
      {props.item.icon}
    </Link>
  )
}
