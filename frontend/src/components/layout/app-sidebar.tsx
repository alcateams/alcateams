import { Hash, LockKeyhole } from 'lucide-react'
import { useLayout } from '@/context/layout-provider'
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarRail,
} from '@/components/ui/sidebar'
import { useCurrentUser } from '@/features/auth/api/current-user'
import { useMyCommunities } from '@/features/communities/api/get-my-communities'
import { AppTitle } from './app-title'
import { sidebarData } from './data/sidebar-data'
import { NavGroup } from './nav-group'

export function AppSidebar() {
  const { collapsible, variant } = useLayout()
  const { data: user } = useCurrentUser()
  const { data: myCommunities } = useMyCommunities()

  if (!user) return null

  return (
    <Sidebar collapsible={collapsible} variant={variant}>
      <SidebarHeader>
        <AppTitle />
      </SidebarHeader>
      <SidebarContent>
        {sidebarData.navGroups.map((props) => (
          <NavGroup key={props.title} {...props} />
        ))}
        {!!myCommunities?.length && (
          <NavGroup
            title='Mes communautés'
            items={myCommunities.map((community) => ({
              title: community.name,
              url: `/communities/${community.id}`,
              icon: community.isPrivate ? LockKeyhole : Hash,
              badge: community.pendingJoinRequestCount
                ? String(community.pendingJoinRequestCount)
                : undefined,
            }))}
          />
        )}
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  )
}
