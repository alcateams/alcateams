import { useState } from 'react'
import { AxiosError } from 'axios'
import { Link, getRouteApi } from '@tanstack/react-router'
import {
  ArrowLeft,
  ChartColumn,
  CircleHelp,
  MessagesSquare,
  Pin,
  Users,
} from 'lucide-react'
import { formatCount, pluralize } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ConfigDrawer } from '@/components/config-drawer'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { useChangeCommunityVisibility } from '../api/change-community-visibility'
import { useCommunity } from '../api/get-community'
import { CommunityAdvancedStats } from '../components/community-advanced-stats'
import { CommunityPreviewStats } from '../components/community-preview-stats'
import { ChannelList, ChannelSelect } from './components/channel-list'
import { ChannelThread } from './components/channel-thread'
import { CommunitySearchForm } from './components/community-search-form'
import { Faq } from './components/faq'
import { KnowledgeBase } from './components/knowledge-base'

const route = getRouteApi('/_authenticated/communities/$communityId')

export function CommunityPage() {
  const { communityId } = route.useParams()
  const { channel: channelId, tab } = route.useSearch()
  const navigate = route.useNavigate()
  const { data: community, isLoading, error } = useCommunity(communityId)

  const [visibilityDialogOpen, setVisibilityDialogOpen] = useState(false)
  const changeVisibility = useChangeCommunityVisibility(communityId)

  const selectChannel = (channel: string) =>
    navigate({ search: { channel }, replace: true })

  // Fall back to the general channel when none (or an unknown one) is selected.
  const channel =
    community?.subGroups.find((subGroup) => subGroup.id === channelId) ??
    community?.subGroups.find((subGroup) => subGroup.kind === 'GENERAL') ??
    community?.subGroups[0]

  return (
    <>
      <Header fixed>
        <Search />
        <div className='ms-auto flex items-center space-x-4'>
          <ThemeSwitch />
          <ConfigDrawer />
          <ProfileDropdown />
        </div>
      </Header>

      <Main fixed className='flex flex-col gap-4'>
        <div className='flex flex-none flex-wrap items-center gap-2'>
          <Button asChild size='icon' variant='ghost' className='-ms-2'>
            <Link to='/communities' aria-label='Retour aux communautés'>
              <ArrowLeft className='rtl:rotate-180' />
            </Link>
          </Button>
          <div className='min-w-0 flex-1'>
            <h2 className='truncate text-2xl font-bold tracking-tight'>
              {community?.name ?? 'Communauté'}
            </h2>
            {community && (
              // On the description line: the header keeps its height, and the count stays visible
              // when a long description gets truncated.
              <div className='flex items-center gap-4 text-muted-foreground'>
                <p className='truncate'>{community.description}</p>
                <p className='flex shrink-0 items-center gap-1.5 text-sm'>
                  <Users aria-hidden className='size-3.5' />
                  <span>
                    <span className='font-medium text-foreground tabular-nums'>
                      {formatCount(community.memberCount)}
                    </span>{' '}
                    {pluralize(community.memberCount, 'membre', 'membres')}
                  </span>
                </p>
              </div>
            )}

            {/* Seul le modérateur peut modifier la visibilité */}
            {community?.role === 'MODERATOR' && (
              <div className='mt-2'>
                <Button
                  variant='outline'
                  size='sm'
                  onClick={() => setVisibilityDialogOpen(true)}
                >
                  {community.isPrivate ? 'Passer en public' : 'Passer en privé'}
                </Button>
              </div>
            )}
          </div>
          {community && channel && (
            <CommunitySearchForm
              // Reset the scope when switching channels.
              key={channel.id}
              communityId={community.id}
              channel={channel}
            />
          )}
        </div>

        {isLoading && (
          <p className='text-muted-foreground'>Chargement de la communauté…</p>
        )}
        {error && <CommunityError error={error} />}

        {community && channel && (
          <Tabs
            value={tab ?? 'channels'}
            onValueChange={(value) =>
              navigate({
                search: {
                  channel: channelId,
                  tab:
                    value === 'faq' ||
                    value === 'knowledge' ||
                    value === 'stats'
                      ? value
                      : undefined,
                },
                replace: true,
              })
            }
            className='min-h-0 flex-1 gap-4'
          >
            <TabsList className='flex-none'>
              <TabsTrigger value='channels'>
                <MessagesSquare /> Canaux
              </TabsTrigger>
              <TabsTrigger value='faq'>
                <CircleHelp /> FAQ
              </TabsTrigger>
              <TabsTrigger value='knowledge'>
                <Pin /> Messages épinglés
              </TabsTrigger>
              <TabsTrigger value='stats'>
                <ChartColumn /> Statistiques
              </TabsTrigger>
            </TabsList>

            <TabsContent
              value='channels'
              // Kept mounted while hidden, so an unsent draft survives a visit to the other tab.
              forceMount
              className='flex min-h-0 flex-col gap-4 data-[state=inactive]:hidden sm:flex-row sm:gap-6'
            >
              <ChannelList
                channels={community.subGroups}
                selectedId={channel.id}
                onSelect={selectChannel}
                className='hidden sm:flex'
              />
              <ChannelSelect
                channels={community.subGroups}
                selectedId={channel.id}
                onSelect={selectChannel}
                className='sm:hidden'
              />
              <ChannelThread
                key={channel.id}
                communityId={community.id}
                channel={channel}
              />
            </TabsContent>

            <TabsContent value='faq' className='flex min-h-0 flex-col'>
              <Faq
                communityId={community.id}
                canEdit={community.role !== 'MEMBER'}
                className='min-h-0 flex-1'
              />
            </TabsContent>

            <TabsContent value='knowledge' className='flex min-h-0 flex-col'>
              <KnowledgeBase
                communityId={community.id}
                onOpenChannel={selectChannel}
                className='min-h-0 flex-1'
              />
            </TabsContent>

            <TabsContent value='stats' className='min-h-0 overflow-y-auto'>
              {/* The same stats as before joining, so members see them without searching for their own community. */}
              <section className='max-w-xl space-y-3 rounded-md border p-4'>
                <h3 className='text-sm font-medium'>
                  Activité de la communauté
                </h3>
                <CommunityPreviewStats stats={community.stats} />
                <CommunityAdvancedStats
                  communityId={community.id}
                  defaultOpen
                />
              </section>
            </TabsContent>
          </Tabs>
        )}
      </Main>

      {/* Fenêtre de confirmation du changement de visibilité */}
      {community && (
        <ConfirmDialog
          open={visibilityDialogOpen}
          onOpenChange={setVisibilityDialogOpen}
          title={
            community.isPrivate
              ? 'Rendre la communauté publique ?'
              : 'Rendre la communauté privée ?'
          }
          desc={
            community.isPrivate
              ? 'Cette communauté deviendra publique et pourra être rejointe par de nouveaux utilisateurs.'
              : 'Cette communauté deviendra privée. Les nouveaux utilisateurs devront demander à la rejoindre. Les membres actuels conserveront leur accès.'
          }
          confirmText='Confirmer'
          cancelBtnText='Annuler'
          isLoading={changeVisibility.isPending}
          handleConfirm={() => {
            changeVisibility.mutate(
              {
                communityId: community.id,
                isPrivate: !community.isPrivate,
              },
              {
                onSuccess: () => setVisibilityDialogOpen(false),
              }
            )
          }}
        />
      )}
    </>
  )
}

function CommunityError({ error }: { error: Error }) {
  const status =
    error instanceof AxiosError ? error.response?.status : undefined
  const message =
    status === 403
      ? "Vous n'êtes pas membre de cette communauté. Rejoignez-la pour accéder à ses échanges."
      : status === 404
        ? 'Cette communauté est introuvable.'
        : 'Impossible de charger la communauté. Réessayez plus tard.'

  return (
    <div className='space-y-3'>
      <p className='text-destructive'>{message}</p>
      <Button asChild variant='outline'>
        <Link to='/communities'>Retour aux communautés</Link>
      </Button>
    </div>
  )
}
