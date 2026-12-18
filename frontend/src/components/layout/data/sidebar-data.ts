import { Users2 } from 'lucide-react'
import { type SidebarData } from '../types'

export const sidebarData: SidebarData = {
  navGroups: [
    {
      title: 'Général',
      items: [
        {
          title: 'Communautés',
          url: '/communities',
          icon: Users2,
        },
        /*
        {
         title: 'Dashboard',
         url: '/',
         icon: LayoutDashboard,
        },
        {
         title: 'Tasks',
         url: '/tasks',
         icon: ListTodo,
        },
        {
         title: 'Apps',
         url: '/apps',
         icon: Package,
        },*/
      ],
    },
  ],
}
