import { Fragment } from 'react'
import { format, isToday, isYesterday } from 'date-fns'
import {
  type InfiniteData,
  type UseInfiniteQueryResult,
} from '@tanstack/react-query'
import { type Message, type MessagePage } from '@/types/api'
import { fr } from 'date-fns/locale'
import { Download, FileText, Pin } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { PENDING_MESSAGE_PREFIX } from '../../api/channel-messages'
import { formatFileSize, isDisplayableImage } from '../../attachments'
import { MessageImage } from './message-image'
import { MessageTags } from './message-tags'

type MessageListProps = {
  communityId: string
  subGroupId: string
  query: UseInfiniteQueryResult<InfiniteData<MessagePage>>
  currentUserId: string | undefined
  /** Opens the pin dialog for a message. */
  onPin: (message: Message) => void
  /** Opens the profile of a message's author. */
  onAuthorClick: (author: Message['author']) => void
  /** Saves a message's attached file. */
  onDownload: (message: Message) => void
  className?: string
}

function formatDay(date: Date): string {
  if (isToday(date)) return "Aujourd'hui"
  if (isYesterday(date)) return 'Hier'
  return format(date, 'd MMMM yyyy', { locale: fr })
}

/** Splits newest-first messages into consecutive runs posted on the same day. */
function groupByDay(messages: Message[]) {
  const groups: { day: string; messages: Message[] }[] = []
  for (const message of messages) {
    const day = formatDay(new Date(message.createdAt))
    const current = groups[groups.length - 1]
    if (current?.day === day) current.messages.push(message)
    else groups.push({ day, messages: [message] })
  }
  return groups
}

export function MessageList({
  communityId,
  subGroupId,
  query,
  currentUserId,
  onPin,
  onAuthorClick,
  onDownload,
  className,
}: MessageListProps) {
  const {
    data,
    isLoading,
    isError,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = query

  if (isLoading) {
    return (
      <p className={cn('p-4 text-sm text-muted-foreground', className)}>
        Chargement des messages…
      </p>
    )
  }

  if (isError) {
    return (
      <p className={cn('p-4 text-sm text-destructive', className)}>
        Impossible de charger les messages. Réessayez plus tard.
      </p>
    )
  }

  const messages = data?.pages.flatMap((page) => page.messages) ?? []

  if (messages.length === 0) {
    return (
      <div className={cn('flex items-center justify-center p-4', className)}>
        <p className='text-sm text-muted-foreground'>
          Aucun message pour l'instant. Lancez la discussion !
        </p>
      </div>
    )
  }

  return (
    // `flex-col-reverse` renders newest-first data bottom-up and keeps the view pinned to
    // the latest message as new ones arrive.
    <div
      className={cn(
        'flex flex-col-reverse gap-3 overflow-y-auto px-4 py-4',
        className
      )}
      role='log'
      aria-live='polite'
      aria-label='Messages'
    >
      {groupByDay(messages).map(({ day, messages: dayMessages }) => (
        <Fragment key={`${day}-${dayMessages[0].id}`}>
          {dayMessages.map((message) => (
            <MessageBubble
              key={message.id}
              communityId={communityId}
              subGroupId={subGroupId}
              message={message}
              isOwn={message.author.id === currentUserId}
              onPin={onPin}
              onAuthorClick={onAuthorClick}
              onDownload={onDownload}
            />
          ))}
          <div className='py-1 text-center text-xs text-muted-foreground'>
            {day}
          </div>
        </Fragment>
      ))}
      {hasNextPage && (
        <div className='flex justify-center'>
          <Button
            variant='ghost'
            size='sm'
            onClick={() => fetchNextPage()}
            disabled={isFetchingNextPage}
          >
            {isFetchingNextPage
              ? 'Chargement…'
              : 'Charger les messages précédents'}
          </Button>
        </div>
      )}
    </div>
  )
}

function MessageBubble({
  communityId,
  subGroupId,
  message,
  isOwn,
  onPin,
  onAuthorClick,
  onDownload,
}: {
  communityId: string
  subGroupId: string
  message: Message
  isOwn: boolean
  onPin: (message: Message) => void
  onAuthorClick: (author: Message['author']) => void
  onDownload: (message: Message) => void
}) {
  const isPending = message.id.startsWith(PENDING_MESSAGE_PREFIX)
  const isPinned = message.pinnedAt !== null
  const createdAt = new Date(message.createdAt)
  // A checked image is shown in the thread (US-054); while it is being sent, it is a card.
  const showImage =
    !isPending &&
    message.attachment !== null &&
    isDisplayableImage(message.attachment.mimeType)

  return (
    <div
      className={cn(
        'group flex max-w-[80%] flex-col gap-1 sm:max-w-md',
        isOwn ? 'items-end self-end' : 'items-start self-start'
      )}
    >
      <div className='flex items-center gap-2 px-1 text-xs text-muted-foreground'>
        <button
          type='button'
          onClick={() => onAuthorClick(message.author)}
          title={`Voir le profil de ${message.author.pseudo}`}
          className='rounded-sm font-medium text-foreground hover:underline focus-visible:underline'
        >
          {isOwn ? 'Vous' : message.author.pseudo}
        </button>
        <time
          dateTime={message.createdAt}
          title={createdAt.toLocaleString('fr-FR')}
        >
          {isPending ? 'Envoi…' : format(createdAt, 'HH:mm')}
        </time>
        {!isPending && (
          <button
            type='button'
            onClick={() => onPin(message)}
            title={isPinned ? 'Modifier l’épingle' : 'Épingler'}
            aria-label={isPinned ? 'Modifier l’épingle' : 'Épingler'}
            className={cn(
              'rounded-sm p-0.5 hover:bg-accent hover:text-accent-foreground focus-visible:opacity-100',
              // Pinned messages always show their pin; others reveal it on hover.
              isPinned
                ? 'text-primary'
                : 'opacity-0 group-hover:opacity-100 pointer-coarse:opacity-100'
            )}
          >
            <Pin className={cn('size-3.5', isPinned && 'fill-current')} />
          </button>
        )}
      </div>
      {/* A message may carry only a file (US-053): no empty bubble then. */}
      {message.text && (
        <p
          className={cn(
            'px-3 py-2 wrap-break-word whitespace-pre-wrap shadow-sm',
            isOwn
              ? 'rounded-[16px_16px_0_16px] bg-primary text-primary-foreground'
              : 'rounded-[16px_16px_16px_0] border bg-popover text-popover-foreground',
            isPending && 'opacity-60'
          )}
        >
          {message.text}
        </p>
      )}
      {showImage && message.attachment && (
        <MessageImage
          communityId={communityId}
          subGroupId={subGroupId}
          messageId={message.id}
          attachment={message.attachment}
        />
      )}
      {message.attachment && !showImage && (
        <button
          type='button'
          onClick={() => onDownload(message)}
          disabled={isPending}
          title={
            isPending
              ? 'Envoi du fichier…'
              : `Télécharger ${message.attachment.name}`
          }
          className='flex max-w-full items-center gap-3 rounded-md border bg-card px-3 py-2 text-left shadow-sm hover:bg-accent disabled:cursor-wait disabled:opacity-60'
        >
          <FileText className='size-8 shrink-0 text-muted-foreground' />
          <span className='min-w-0'>
            <span className='block truncate text-sm font-medium'>
              {message.attachment.name}
            </span>
            <span className='text-xs text-muted-foreground'>
              {isPending ? 'Envoi…' : formatFileSize(message.attachment.size)}
            </span>
          </span>
          {!isPending && (
            <Download className='size-4 shrink-0 text-muted-foreground' />
          )}
        </button>
      )}
      <MessageTags tags={message.tags} className='px-1' />
    </div>
  )
}
