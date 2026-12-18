import { AxiosError } from 'axios'
import { format } from 'date-fns'
import {
  type InfiniteData,
  type UseInfiniteQueryResult,
} from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { type FileSearchPage, type FileSearchResult } from '@/types/api'
import { fr } from 'date-fns/locale'
import { ChevronRight, Download } from 'lucide-react'
import { handleServerError } from '@/lib/handle-server-error'
import { Button } from '@/components/ui/button'
import { downloadAttachment } from '../../communities/api/channel-messages'
import { ATTACHMENT_CATEGORY_ICONS } from '../../communities/attachment-category'
import { formatFileSize } from '../../communities/attachments'
import { Snippet } from './snippet'

type FileResultsProps = {
  query: UseInfiniteQueryResult<InfiniteData<FileSearchPage>>
}

export function FileResults({ query }: FileResultsProps) {
  const {
    data,
    isLoading,
    isError,
    error,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = query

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
  if (results.length === 0) {
    return <p className='text-sm text-muted-foreground'>Aucun fichier.</p>
  }

  const total = data?.pages[0]?.total ?? results.length
  return (
    <section aria-label='Résultats' className='flex flex-col gap-3'>
      <p className='text-sm text-muted-foreground'>
        {total > 1 ? `Environ ${total} fichiers` : '1 fichier'}
      </p>
      <ul className='flex flex-col divide-y rounded-md border'>
        {results.map((result) => (
          <li key={result.id}>
            <FileResultItem result={result} />
          </li>
        ))}
      </ul>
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

function FileResultItem({ result }: { result: FileSearchResult }) {
  const { file } = result
  const Icon = ATTACHMENT_CATEGORY_ICONS[file.category]
  const name = file.name.map((part) => part.text).join('')
  return (
    <div className='flex items-center gap-3 px-4 py-3'>
      <Icon
        aria-hidden='true'
        className='size-5 shrink-0 text-muted-foreground'
      />
      <div className='flex min-w-0 flex-1 flex-col gap-1'>
        <div className='flex items-baseline gap-2'>
          <Snippet parts={file.name} className='text-sm font-medium' />
          <span className='shrink-0 text-xs text-muted-foreground'>
            {formatFileSize(file.size)}
          </span>
        </div>
        <p className='flex min-w-0 flex-wrap items-center gap-1 text-xs text-muted-foreground'>
          <span>{result.author.pseudo} ·</span>
          <Link
            to='/communities/$communityId'
            params={{ communityId: result.community.id }}
            search={{ channel: result.subGroup.id }}
            className='flex min-w-0 items-center gap-1 hover:underline'
          >
            <span className='truncate'>{result.community.name}</span>
            <ChevronRight className='size-3 shrink-0' />
            <span className='truncate'># {result.subGroup.name}</span>
          </Link>
          <span>·</span>
          <time dateTime={result.createdAt}>
            {format(new Date(result.createdAt), "d MMM yyyy 'à' HH:mm", {
              locale: fr,
            })}
          </time>
        </p>
      </div>
      <Button
        variant='outline'
        size='sm'
        aria-label={`Télécharger ${name}`}
        onClick={() =>
          downloadAttachment(
            result.community.id,
            result.subGroup.id,
            result.id,
            { name }
          ).catch(handleServerError)
        }
      >
        <Download aria-hidden='true' />
        Télécharger
      </Button>
    </div>
  )
}
