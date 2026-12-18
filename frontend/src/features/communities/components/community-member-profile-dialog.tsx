import { useState } from 'react'
import { isAxiosError } from 'axios'
import { type ActivityPeriod } from '@/types/api'
import {
  CalendarDays,
  ChartColumn,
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
import { useMemberActivity, useMemberProfile } from '../api/get-member'
import { useWarnMember } from '../api/warn-member'
import { ROLE_LABELS, roleBadgeVariant } from '../role-labels'
import { ActivityHistogram } from './activity-histogram'

/** Enough to open a profile, from a row of the member list or the author of a message. */
export type MemberRef = { userId: string; pseudo: string }

type CommunityMemberProfileDialogProps = {
  communityId: string
  /** The member whose profile is shown; `null` closes the dialog. */
  member: MemberRef | null
  onOpenChange: (open: boolean) => void
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

/**
 * A member's profile: join date, message count and activity histogram for every member of the
 * community; the email, warning count and the warn / exclude actions for a moderator only (the
 * server decides, by leaving `email` null for anyone else).
 */
export function CommunityMemberProfileDialog({
  communityId,
  member,
  onOpenChange,
}: CommunityMemberProfileDialogProps) {
  return (
    <Dialog open={member !== null} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-lg'>
        {/* Keyed by member so the period tab resets when another profile is opened. */}
        {member && (
          <ProfileBody
            key={member.userId}
            communityId={communityId}
            member={member}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

type ProfileBodyProps = {
  communityId: string
  member: MemberRef
  onClose: () => void
}

function ProfileBody({ communityId, member, onClose }: ProfileBodyProps) {
  const profile = useMemberProfile(communityId, member.userId, true)
  const [period, setPeriod] = useState<ActivityPeriod>('12m')
  // Waits for the profile: if the author has left, there is no histogram to fetch either.
  const activity = useMemberActivity(
    communityId,
    member.userId,
    period,
    profile.isSuccess
  )
  const { data: currentUser } = useCurrentUser()
  const warnMember = useWarnMember(communityId)
  const excludeMember = useExcludeMember(communityId)

  const data = profile.data
  const isSelf = member.userId === currentUser?.id
  const isModeratorView = data !== undefined && data.email !== null
  // A moderator cannot be excluded (protects the creator); enforced server-side too.
  const canExclude = isModeratorView && !isSelf && data.role !== 'MODERATOR'
  const hasLeft =
    isAxiosError(profile.error) && profile.error.response?.status === 404

  const handleWarn = () => {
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
    excludeMember.mutate(
      { communityId, userId: member.userId },
      {
        onSuccess: () => {
          toast.success(`${member.pseudo} a été exclu de la communauté`)
          onClose()
        },
        onError: handleServerError,
      }
    )
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className='flex items-center gap-2'>
          {member.pseudo}
          {data && (
            <Badge variant={roleBadgeVariant(data.role)}>
              {ROLE_LABELS[data.role]}
            </Badge>
          )}
        </DialogTitle>
        <DialogDescription>
          {isModeratorView ? data.email : 'Profil du membre'}
        </DialogDescription>
      </DialogHeader>

      {profile.isPending ? (
        <p className='text-sm text-muted-foreground'>Chargement du profil…</p>
      ) : profile.isError ? (
        <p className='text-sm text-muted-foreground'>
          {hasLeft
            ? 'Ce membre ne fait plus partie de la communauté.'
            : 'Impossible de charger le profil.'}
        </p>
      ) : (
        <div className='space-y-5'>
          <dl className='grid gap-3 text-sm'>
            <div className='flex items-center gap-2'>
              <CalendarDays className='size-4 text-muted-foreground' />
              <dt className='text-muted-foreground'>Membre depuis</dt>
              <dd className='ms-auto font-medium'>
                {formatDate(profile.data.joinedAt)}
              </dd>
            </div>
            <div className='flex items-center gap-2'>
              <MessageSquare className='size-4 text-muted-foreground' />
              <dt className='text-muted-foreground'>Messages</dt>
              <dd className='ms-auto font-medium'>
                {profile.data.messageCount}
                {profile.data.lastMessageAt && (
                  <span className='ms-1 font-normal text-muted-foreground'>
                    (dernier le {formatDate(profile.data.lastMessageAt)})
                  </span>
                )}
              </dd>
            </div>
            {profile.data.warningCount !== null && (
              <div className='flex items-center gap-2'>
                <TriangleAlert className='size-4 text-muted-foreground' />
                <dt className='text-muted-foreground'>Avertissements</dt>
                <dd className='ms-auto font-medium'>
                  {profile.data.warningCount}
                </dd>
              </div>
            )}
          </dl>

          <section className='space-y-2'>
            <h4 className='flex items-center gap-2 text-sm font-medium'>
              <ChartColumn className='size-4 text-muted-foreground' />
              Activité
            </h4>
            <ActivityHistogram
              activity={activity}
              period={period}
              onPeriodChange={setPeriod}
            />
          </section>
        </div>
      )}

      {isModeratorView && !isSelf && (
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
                  <AlertDialogTitle>Exclure {member.pseudo} ?</AlertDialogTitle>
                  <AlertDialogDescription>
                    {member.pseudo} n'aura plus accès à la communauté ni à ses
                    salons. Cette action est définitive (le membre peut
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
    </>
  )
}
