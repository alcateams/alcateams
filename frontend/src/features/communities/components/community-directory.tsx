import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { type Community, type CommunitySearchResult } from '@/types/api'
import { Check, Clock, Hash, LockKeyhole, LogOut, Users } from 'lucide-react'
import { toast } from 'sonner'
import { handleServerError } from '@/lib/handle-server-error'
import { cn } from '@/lib/utils'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useMyCommunities } from '../api/get-my-communities'
import { useJoinCommunity } from '../api/join-community'
import { useRequestToJoin } from '../api/request-to-join'
import {
  MIN_SEARCH_LENGTH,
  useSearchCommunities,
} from '../api/search-communities'
import { ROLE_LABELS } from '../role-labels'
import { CommunityAdvancedStats } from './community-advanced-stats'
import { CommunityLeaveDialog } from './community-leave-dialog'
import { CommunityMembersSheet } from './community-members-sheet'
import { CommunityPreviewStats } from './community-preview-stats'

/** Every community, searchable; joined ones carry the member actions, the others a join button. */
export function CommunityDirectory() {
  const [term, setTerm] = useState('')
  const debouncedTerm = useDebouncedValue(term, 300)
  const [managed, setManaged] = useState<Community | null>(null)
  const [leaving, setLeaving] = useState<Community | null>(null)

  const {
    data,
    isFetching,
    isError,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useSearchCommunities(debouncedTerm)
  const results = data?.pages.flat()
  const { data: myCommunities } = useMyCommunities()
  // The search result has no role: it comes from the user's own communities.
  const joined = new Map(
    (myCommunities ?? []).map((community) => [community.id, community])
  )

  const joinCommunity = useJoinCommunity({
    onSuccess: (community) => {
      toast.success(`Vous avez rejoint « ${community.name} »`)
    },
  })

  const requestToJoin = useRequestToJoin()

  const handleJoin = (community: CommunitySearchResult) => {
    // A private community can't be joined directly: ask its moderators instead.
    if (community.isPrivate) {
      requestToJoin.mutate(community.id, {
        onSuccess: () => {
          toast.success(
            `Demande envoyée : les modérateurs de « ${community.name} » vont l'examiner`
          )
        },
        onError: handleServerError,
      })
      return
    }
    joinCommunity.mutate(community.id, {
      onError: handleServerError,
    })
  }

  const trimmedLength = debouncedTerm.trim().length
  const hasSearched = trimmedLength === 0 || trimmedLength >= MIN_SEARCH_LENGTH
  const noResults =
    hasSearched && !isFetching && !isError && (results?.length ?? 0) === 0

  return (
    <>
      <Input
        placeholder='Rechercher une communauté…'
        aria-label='Rechercher une communauté'
        value={term}
        maxLength={100}
        onChange={(event) => setTerm(event.target.value)}
        className='max-w-md'
      />

      <div className='grid gap-3 lg:grid-cols-2'>
        {!hasSearched && (
          <p className='py-6 text-sm text-muted-foreground'>
            Saisissez au moins {MIN_SEARCH_LENGTH} caractères pour lancer la
            recherche.
          </p>
        )}

        {hasSearched && isError && !isFetching && (
          <p className='py-6 text-sm text-destructive'>
            Impossible de charger les communautés. Réessayez plus tard.
          </p>
        )}

        {noResults && (
          <p className='py-6 text-sm text-muted-foreground'>
            {trimmedLength === 0
              ? "Aucune communauté pour l'instant. Créez la première."
              : 'Aucun résultat.'}
          </p>
        )}

        {hasSearched &&
          // The server sends not-yet-joined communities first.
          results?.map((community) => (
            <CommunityResult
              key={community.id}
              community={community}
              membership={joined.get(community.id)}
              isJoining={
                (joinCommunity.isPending &&
                  joinCommunity.variables === community.id) ||
                (requestToJoin.isPending &&
                  requestToJoin.variables === community.id)
              }
              onJoin={() => handleJoin(community)}
              onLeave={setLeaving}
              onManage={setManaged}
            />
          ))}
      </div>

      {hasSearched && hasNextPage && (
        <Button
          variant='outline'
          className='self-center'
          onClick={() => fetchNextPage()}
          disabled={isFetchingNextPage}
        >
          {isFetchingNextPage ? 'Chargement…' : 'Voir plus'}
        </Button>
      )}

      {managed && (
        <CommunityMembersSheet
          communityId={managed.id}
          communityName={managed.name}
          canManage={managed.myRole === 'MODERATOR'}
          isPrivate={managed.isPrivate}
          open={managed !== null}
          onOpenChange={(open) => {
            if (!open) setManaged(null)
          }}
        />
      )}

      <CommunityLeaveDialog
        community={leaving}
        onOpenChange={(open) => {
          if (!open) setLeaving(null)
        }}
      />
    </>
  )
}

// A community's moderators (MODERATOR, COMODERATOR) may see its member list.
function canSeeMembers(community: Community): boolean {
  return community.myRole === 'MODERATOR' || community.myRole === 'COMODERATOR'
}

type CommunityResultProps = {
  community: CommunitySearchResult
  /** The user's own copy of the community, with their role, when they are a member. */
  membership: Community | undefined
  isJoining: boolean
  onJoin: () => void
  onLeave: (community: Community) => void
  onManage: (community: Community) => void
}

function CommunityResult({
  community,
  membership,
  isJoining,
  onJoin,
  onLeave,
  onManage,
}: CommunityResultProps) {
  return (
    <div
      className={cn(
        'flex flex-col rounded-md border p-3',
        membership && 'border-2 border-primary bg-primary/5'
      )}
    >
      {membership && (
        <Badge className='mb-2 gap-1.5 self-start px-2.5 py-1 text-sm'>
          <Check className='size-4' aria-hidden='true' />
          Vous êtes {ROLE_LABELS[membership.myRole].toLowerCase()}
        </Badge>
      )}
      <div className='flex items-start justify-between gap-3'>
        <div className='min-w-0'>
          {membership ? (
            <Link
              to='/communities/$communityId'
              params={{ communityId: community.id }}
              className='font-medium hover:underline'
            >
              {community.name}
            </Link>
          ) : (
            <p className='font-medium'>{community.name}</p>
          )}
          <p className='truncate text-sm text-muted-foreground'>
            {community.description}
          </p>
          {community.category && (
            <Badge variant='secondary' className='mt-1'>
              {community.category.label}
            </Badge>
          )}
          {community.isPrivate && (
            <p className='mt-1 flex items-center gap-1 text-xs text-muted-foreground'>
              <LockKeyhole className='size-3' />
              Communauté privée
            </p>
          )}
          {community.subGroups.length > 0 && (
            <div className='mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground'>
              {community.subGroups.map((subGroup) =>
                membership ? (
                  <Link
                    key={subGroup.id}
                    to='/communities/$communityId'
                    params={{ communityId: community.id }}
                    search={{ channel: subGroup.id }}
                    className='flex items-center gap-1 hover:text-foreground hover:underline'
                  >
                    <Hash className='size-3' />
                    {subGroup.name}
                  </Link>
                ) : (
                  <span key={subGroup.id} className='flex items-center gap-1'>
                    <Hash className='size-3' />
                    {subGroup.name}
                  </span>
                )
              )}
            </div>
          )}
        </div>
        {membership ? (
          <Button
            variant='ghost'
            size='sm'
            className='shrink-0 text-muted-foreground hover:text-destructive'
            onClick={() => onLeave(membership)}
          >
            <LogOut /> Quitter
          </Button>
        ) : community.hasPendingJoinRequest ? (
          <Button variant='outline' size='sm' disabled className='shrink-0'>
            <Clock /> Demande envoyée
          </Button>
        ) : community.isPrivate ? (
          <Button
            size='sm'
            className='shrink-0'
            onClick={onJoin}
            disabled={isJoining}
          >
            <LockKeyhole /> Demander l'accès
          </Button>
        ) : (
          <Button
            size='sm'
            className='shrink-0'
            onClick={onJoin}
            disabled={isJoining}
          >
            Rejoindre
          </Button>
        )}
      </div>
      <CommunityPreviewStats stats={community.stats} className='mt-3' />
      <CommunityAdvancedStats communityId={community.id} className='mt-1' />
      {membership && canSeeMembers(membership) && (
        <Button
          variant='outline'
          size='sm'
          className='mt-3 self-start'
          onClick={() => onManage(membership)}
        >
          <Users className='size-4' /> Gérer les membres
          {membership.pendingJoinRequestCount > 0 && (
            <Badge
              variant='destructive'
              className='ms-1 rounded-full px-1.5'
              title="Demandes d'accès en attente"
            >
              {membership.pendingJoinRequestCount}
              <span className='sr-only'> demande(s) d'accès en attente</span>
            </Badge>
          )}
        </Button>
      )}
    </div>
  )
}
