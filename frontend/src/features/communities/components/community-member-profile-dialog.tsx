import { type CommunityMember } from '@/types/api'
import {
  CalendarDays,
  LogOut,
  MessageSquare,
  TriangleAlert,
} from 'lucide-react'
import { toast } from 'sonner'
import { handleServerError } from '@/lib/handle-server-error'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useCurrentUser } from '@/features/auth/api/current-user'
import { useExcludeMember } from '../api/exclude-member'
import { useMemberProfile } from '../api/get-member'
import { useWarnMember } from '../api/warn-member'
import { ROLE_LABELS, roleBadgeVariant } from '../role-labels'

type CommunityMemberProfileDialogProps = {
  communityId: string
  /** The member whose profile is shown; `null` closes the dialog. */
  member: CommunityMember | null
  onOpenChange: (open: boolean) => void
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

export function CommunityMemberProfileDialog({
  communityId,
  member,
  onOpenChange,
}: CommunityMemberProfileDialogProps) {
  const open = member !== null
  const { data: profile, isLoading } = useMemberProfile(
    communityId,
    member?.userId ?? null,
    open
  )
  const { data: currentUser } = useCurrentUser()
  const warnMember = useWarnMember(communityId)
  const excludeMember = useExcludeMember(communityId)

  const isSelf = member?.userId === currentUser?.id
  // A moderator cannot be excluded (protects the creator); enforced server-side too.
  const canExclude = !isSelf && member?.role !== 'MODERATOR'

  const handleWarn = () => {
    if (!member) return
    warnMember.mutate(
      { communityId, userId: member.userId },
      {
        onSuccess: () => {
          toast.success(`Avertissement envoyé à ${member.pseudo}`)
        },
        onError: handleServerError,
      }
    )
  }

  const handleExclude = () => {
    if (!member) return
    excludeMember.mutate(
      { communityId, userId: member.userId },
      {
        onSuccess: () => {
          toast.success(`${member.pseudo} a été exclu de la communauté`)
          onOpenChange(false)
        },
        onError: handleServerError,
      }
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className='flex items-center gap-2'>
            {member?.pseudo}
            {member && (
              <Badge variant={roleBadgeVariant(member.role)}>
                {ROLE_LABELS[member.role]}
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription>{member?.email}</DialogDescription>
        </DialogHeader>

        {isLoading || !profile ? (
          <p className='text-sm text-muted-foreground'>Chargement du profil…</p>
        ) : (
          <dl className='grid gap-3 text-sm'>
            <div className='flex items-center gap-2'>
              <CalendarDays className='size-4 text-muted-foreground' />
              <dt className='text-muted-foreground'>Membre depuis</dt>
              <dd className='ms-auto font-medium'>
                {formatDate(profile.joinedAt)}
              </dd>
            </div>
            <div className='flex items-center gap-2'>
              <MessageSquare className='size-4 text-muted-foreground' />
              <dt className='text-muted-foreground'>Messages</dt>
              <dd className='ms-auto font-medium'>
                {profile.messageCount}
                {profile.lastMessageAt && (
                  <span className='ms-1 font-normal text-muted-foreground'>
                    (dernier le {formatDate(profile.lastMessageAt)})
                  </span>
                )}
              </dd>
            </div>
            <div className='flex items-center gap-2'>
              <TriangleAlert className='size-4 text-muted-foreground' />
              <dt className='text-muted-foreground'>Avertissements</dt>
              <dd className='ms-auto font-medium'>{profile.warningCount}</dd>
            </div>
          </dl>
        )}

        {!isSelf && (
          <DialogFooter className='gap-2 sm:justify-between'>
            <Button
              variant='outline'
              onClick={handleWarn}
              disabled={warnMember.isPending}
            >
              <TriangleAlert className='size-4' /> Mettre un avertissement
            </Button>
            {canExclude && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant='destructive'
                    disabled={excludeMember.isPending}
                  >
                    <LogOut className='size-4' /> Exclure de la communauté
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      Exclure {member?.pseudo} ?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      {member?.pseudo} n'aura plus accès à la communauté ni à
                      ses salons. Cette action est définitive (le membre peut
                      re-rejoindre ensuite).
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Annuler</AlertDialogCancel>
                    <AlertDialogAction onClick={handleExclude}>
                      Exclure
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
