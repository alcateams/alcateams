import { AxiosError } from 'axios'
import { format } from 'date-fns'
import {
  type InfiniteData,
  type UseInfiniteQueryResult,
} from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  type FaqSearchResult,
  type MessageSearchPage,
  type MessageSearchResult,
  type SnippetPart,
} from '@/types/api'
import { fr } from 'date-fns/locale'
import { ChevronRight, CircleHelp, Pin } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

type SearchResultsProps = {
  query: UseInfiniteQueryResult<InfiniteData<MessageSearchPage>>
  hasQuery: boolean
}

export function SearchResults({ query, hasQuery }: SearchResultsProps) {
  const {
    data,
    isLoading,
    isError,
    error,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = query

  if (!hasQuery) {
    return (
      <p className='text-sm text-muted-foreground'>
        Saisissez un mot ou un pseudo pour lancer la recherche.
      </p>
    )
  }
  if (isLoading) {
    return <p className='text-sm text-muted-foreground'>Recherche…</p>
  }
  if (isError) {
    const unavailable =
      error instanceof AxiosError && error.response?.status === 503
    return (
      <p className='text-sm text-destructive'>
        {unavailable
          ? "La recherche n'est pas disponible pour le moment."
          : 'Impossible de lancer la recherche. Réessayez plus tard.'}
      </p>
    )
  }

  const results = data?.pages.flatMap((page) => page.results) ?? []
  const faq = data?.pages[0]?.faq ?? []
  if (results.length === 0 && faq.length === 0) {
    return <p className='text-sm text-muted-foreground'>Aucun résultat.</p>
  }

  const total = data?.pages[0]?.total ?? results.length
  return (
    <section aria-label='Résultats' className='flex flex-col gap-3'>
      {faq.length > 0 && (
        <div className='flex flex-col gap-2'>
          <h3 className='flex items-center gap-1.5 text-sm font-semibold'>
            <CircleHelp aria-hidden='true' className='size-4' />
            FAQ
          </h3>
          <ul className='flex flex-col gap-2'>
            {faq.map((entry) => (
              <li key={entry.id}>
                <FaqResultItem entry={entry} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {results.length > 0 && (
        <>
          <p className='text-sm text-muted-foreground'>
            {total > 1 ? `Environ ${total} messages` : '1 message'}
          </p>
          <ul className='flex flex-col divide-y rounded-md border'>
            {results.map((result) => (
              <li key={result.id}>
                <SearchResultItem result={result} />
              </li>
            ))}
          </ul>
        </>
      )}
      {hasNextPage && (
        <Button
          variant='outline'
          className='self-center'
          onClick={() => fetchNextPage()}
          disabled={isFetchingNextPage}
        >
          {isFetchingNextPage ? 'Chargement…' : 'Plus de résultats'}
        </Button>
      )}
    </section>
  )
}

function SearchResultItem({ result }: { result: MessageSearchResult }) {
  const date = new Date(result.createdAt)
  return (
    <Link
      to='/communities/$communityId'
      params={{ communityId: result.community.id }}
      search={{ channel: result.subGroup.id }}
      className='flex flex-col gap-1 px-4 py-3 hover:bg-accent'
    >
      <span className='flex min-w-0 items-center gap-1 text-xs text-muted-foreground'>
        <span className='truncate'>{result.community.name}</span>
        <ChevronRight className='size-3 shrink-0' />
        <span className='truncate'># {result.subGroup.name}</span>
      </span>
      <span className='flex items-baseline gap-2'>
        <span className='text-sm font-medium'>{result.author.pseudo}</span>
        {result.pinned && (
          <Badge variant='secondary' className='gap-1'>
            <Pin aria-hidden='true' className='size-3' />
            Épinglé
          </Badge>
        )}
        <time
          dateTime={result.createdAt}
          className='text-xs text-muted-foreground'
        >
          {format(date, "d MMM yyyy 'à' HH:mm", { locale: fr })}
        </time>
      </span>
      <Snippet parts={result.snippet} />
    </Link>
  )
}

function FaqResultItem({ entry }: { entry: FaqSearchResult }) {
  return (
    <Link
      to='/communities/$communityId'
      params={{ communityId: entry.community.id }}
      search={{ tab: 'faq' }}
      className='flex flex-col gap-1 rounded-md border bg-accent/40 px-4 py-3 hover:bg-accent'
    >
      <span className='truncate text-xs text-muted-foreground'>
        {entry.community.name}
      </span>
      <Snippet parts={entry.question} className='text-sm font-medium' />
      <Snippet parts={entry.answer} />
    </Link>
  )
}

function Snippet({
  parts,
  className = 'text-sm',
}: {
  parts: SnippetPart[]
  className?: string
}) {
  return (
    <p className={`${className} break-words whitespace-pre-wrap`}>
      {parts.map((part, index) =>
        part.highlighted ? (
          <mark
            key={index}
            className='rounded-sm bg-yellow-200 px-0.5 text-foreground dark:bg-yellow-500/40'
          >
            {part.text}
          </mark>
        ) : (
          <span key={index}>{part.text}</span>
        )
      )}
    </p>
  )
}
