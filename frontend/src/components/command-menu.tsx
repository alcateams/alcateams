import React, { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { type SnippetPart } from '@/types/api'
import { CircleHelp, MessageSquare, Search, Users2 } from 'lucide-react'
import { useSearch } from '@/context/search-provider'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import {
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { useMyCommunities } from '@/features/communities/api/get-my-communities'
import { useSearchMessages } from '@/features/search/api/search-messages'
import { ScrollArea } from './ui/scroll-area'

const MAX_MESSAGES = 5
const MAX_FAQ = 3

const toText = (parts: SnippetPart[]) => parts.map((part) => part.text).join('')

export function CommandMenu() {
  const navigate = useNavigate()
  const { open, setOpen } = useSearch()
  const [term, setTerm] = useState('')
  const q = useDebouncedValue(term.trim(), 300)

  const { data: communities } = useMyCommunities()
  const { data, isFetching } = useSearchMessages(
    { q, sort: 'relevance' },
    { enabled: true }
  )

  const lower = q.toLowerCase()
  const matchingCommunities = q
    ? (communities ?? []).filter(({ name }) =>
        name.toLowerCase().includes(lower)
      )
    : []
  const faq = q ? (data?.pages[0]?.faq ?? []).slice(0, MAX_FAQ) : []
  const messages = q
    ? (data?.pages[0]?.results ?? []).slice(0, MAX_MESSAGES)
    : []

  const runCommand = React.useCallback(
    (command: () => unknown) => {
      setOpen(false)
      command()
    },
    [setOpen]
  )

  return (
    // Results come from the server: cmdk must not filter them again.
    <CommandDialog
      modal
      open={open}
      onOpenChange={setOpen}
      shouldFilter={false}
      title='Recherche'
      description='Rechercher des messages, la FAQ et vos communautés'
    >
      <CommandInput
        value={term}
        onValueChange={setTerm}
        placeholder='Rechercher des messages, la FAQ, des communautés…'
        maxLength={200}
      />
      <CommandList>
        <ScrollArea type='hover' className='h-72 pe-1'>
          {!q ? (
            <p className='py-6 text-center text-sm text-muted-foreground'>
              Saisissez un mot ou un pseudo pour lancer la recherche.
            </p>
          ) : (
            matchingCommunities.length + faq.length + messages.length === 0 && (
              <p className='py-6 text-center text-sm text-muted-foreground'>
                {isFetching ? 'Recherche…' : 'Aucun résultat.'}
              </p>
            )
          )}
          {matchingCommunities.length > 0 && (
            <CommandGroup heading='Communautés'>
              {matchingCommunities.map((community) => (
                <CommandItem
                  key={community.id}
                  value={`community-${community.id}`}
                  onSelect={() =>
                    runCommand(() =>
                      navigate({
                        to: '/communities/$communityId',
                        params: { communityId: community.id },
                      })
                    )
                  }
                >
                  <Users2 />
                  <span className='truncate'>{community.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {faq.length > 0 && (
            <CommandGroup heading='FAQ'>
              {faq.map((entry) => (
                <CommandItem
                  key={entry.id}
                  value={`faq-${entry.id}`}
                  onSelect={() =>
                    runCommand(() =>
                      navigate({
                        to: '/communities/$communityId',
                        params: { communityId: entry.community.id },
                        search: { tab: 'faq' },
                      })
                    )
                  }
                >
                  <CircleHelp />
                  <span className='flex min-w-0 flex-col'>
                    <span className='truncate'>{toText(entry.question)}</span>
                    <span className='truncate text-xs text-muted-foreground'>
                      {entry.community.name}
                    </span>
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {messages.length > 0 && (
            <CommandGroup heading='Messages'>
              {messages.map((result) => (
                <CommandItem
                  key={result.id}
                  value={`message-${result.id}`}
                  onSelect={() =>
                    runCommand(() =>
                      navigate({
                        to: '/communities/$communityId',
                        params: { communityId: result.community.id },
                        search: { channel: result.subGroup.id },
                      })
                    )
                  }
                >
                  <MessageSquare />
                  <span className='flex min-w-0 flex-col'>
                    <span className='truncate'>{toText(result.snippet)}</span>
                    <span className='truncate text-xs text-muted-foreground'>
                      {result.author.pseudo} · {result.community.name} #{' '}
                      {result.subGroup.name}
                    </span>
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {q && (
            <CommandGroup>
              <CommandItem
                value='see-all'
                onSelect={() =>
                  runCommand(() => navigate({ to: '/search', search: { q } }))
                }
              >
                <Search />
                Voir tous les résultats pour « {q} »
              </CommandItem>
            </CommandGroup>
          )}
        </ScrollArea>
      </CommandList>
    </CommandDialog>
  )
}
