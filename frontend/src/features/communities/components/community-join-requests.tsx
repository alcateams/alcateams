import { type JoinRequest, type JoinRequestDecision } from '@/types/api'
import { Check, X } from 'lucide-react'
import { toast } from 'sonner'
import { handleServerError } from '@/lib/handle-server-error'
import { Button } from '@/components/ui/button'
import { useDecideJoinRequest, useJoinRequests } from '../api/join-requests'

type CommunityJoinRequestsProps = {
  communityId: string
  enabled: boolean
}

const DECISION_MESSAGES: Record<
  JoinRequestDecision,
  (pseudo: string) => string
> = {
  ACCEPTED: (pseudo) => `${pseudo} a rejoint la communauté`,
  REJECTED: (pseudo) => `La demande de ${pseudo} a été refusée`,
}

/** Pending requests to join a private community, which its moderators accept or reject. */
export function CommunityJoinRequests({
  communityId,
  enabled,
}: CommunityJoinRequestsProps) {
  const {
    data: requests,
    isLoading,
    isError,
  } = useJoinRequests(communityId, enabled)
  const decide = useDecideJoinRequest(communityId)

  const handleDecision = (
    request: JoinRequest,
    status: JoinRequestDecision
  ) => {
    decide.mutate(
      { userId: request.userId, status },
      {
        onSuccess: () =>
          toast.success(DECISION_MESSAGES[status](request.pseudo)),
        onError: handleServerError,
      }
    )
  }

  return (
    <section className='space-y-2'>
      <h3 className='text-sm font-semibold'>
        Demandes en attente
        {requests && requests.length > 0 && ` (${requests.length})`}
      </h3>
      {isLoading && (
        <p className='text-sm text-muted-foreground'>
          Chargement des demandes…
        </p>
      )}
      {isError && (
        <p className='text-sm text-destructive'>
          Impossible de charger les demandes. Réessayez plus tard.
        </p>
      )}
      {requests && requests.length === 0 && (
        <p className='text-sm text-muted-foreground'>
          Aucune demande en attente.
        </p>
      )}
      {requests && requests.length > 0 && (
        <ul className='divide-y rounded-md border'>
          {requests.map((request) => {
            const isDeciding =
              decide.isPending && decide.variables?.userId === request.userId
            return (
              <li
                key={request.userId}
                className='flex items-center justify-between gap-3 p-3'
              >
                <div className='min-w-0'>
                  <p className='font-medium'>{request.pseudo}</p>
                  <p className='truncate text-sm text-muted-foreground'>
                    {request.email} · demandé le{' '}
                    {new Date(request.requestedAt).toLocaleDateString('fr-FR')}
                  </p>
                </div>
                <div className='flex shrink-0 gap-2'>
                  <Button
                    size='sm'
                    disabled={isDeciding}
                    onClick={() => handleDecision(request, 'ACCEPTED')}
                  >
                    <Check /> Accepter
                  </Button>
                  <Button
                    size='sm'
                    variant='outline'
                    disabled={isDeciding}
                    onClick={() => handleDecision(request, 'REJECTED')}
                  >
                    <X /> Refuser
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
