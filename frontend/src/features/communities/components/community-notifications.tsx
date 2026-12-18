import { type Notification } from '@/types/api'
import { Bell } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useNotifications } from '../api/get-notifications'
import { ROLE_LABELS } from '../role-labels'

export function CommunityNotifications() {
  const { data: notifications } = useNotifications()
  const items = notifications ?? []
  const unread = items.filter((notification) => !notification.read).length

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant='ghost' size='icon' className='relative'>
          <Bell className='size-5' />
          {unread > 0 && (
            <Badge
              variant='destructive'
              className='absolute -end-1 -top-1 size-4 justify-center rounded-full p-0 text-[10px]'
            >
              {unread > 9 ? '9+' : unread}
            </Badge>
          )}
          <span className='sr-only'>Notifications</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-80'>
        <DropdownMenuLabel>Notifications</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {items.length === 0 ? (
          <p className='px-2 py-4 text-center text-sm text-muted-foreground'>
            Aucune notification.
          </p>
        ) : (
          <ul className='max-h-80 overflow-auto'>
            {items.map((notification) => (
              <li
                key={notification.id}
                className='px-2 py-2 text-sm hover:bg-accent'
              >
                <NotificationText notification={notification} />
              </li>
            ))}
          </ul>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function NotificationText({ notification }: { notification: Notification }) {
  const community = `« ${notification.communityName} »`

  switch (notification.type) {
    case 'ROLE_CHANGED':
      return (
        <>
          Vous êtes maintenant{' '}
          <span className='font-medium'>
            {notification.role
              ? ROLE_LABELS[notification.role].toLowerCase()
              : 'membre'}
          </span>{' '}
          de {community}.
        </>
      )
    case 'WARNING':
      return (
        <>
          Vous avez reçu un <span className='font-medium'>avertissement</span>{' '}
          dans {community}.
        </>
      )
    case 'EXCLUDED':
      return (
        <>
          Vous avez été <span className='font-medium'>exclu</span> de{' '}
          {community}.
        </>
      )
    case 'JOIN_REQUEST_RECEIVED':
      return (
        <>
          Nouvelle demande d'accès à {community} : ouvrez « Gérer les membres »
          pour y répondre.
        </>
      )
    case 'JOIN_REQUEST_ACCEPTED':
      return (
        <>
          Votre demande pour rejoindre {community} a été{' '}
          <span className='font-medium'>acceptée</span>.
        </>
      )
    case 'JOIN_REQUEST_REJECTED':
      return (
        <>
          Votre demande pour rejoindre {community} a été{' '}
          <span className='font-medium'>refusée</span>.
        </>
      )
  }
}
