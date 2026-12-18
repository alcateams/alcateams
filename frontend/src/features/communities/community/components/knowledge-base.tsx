import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { type KnowledgeEntry, type Message } from '@/types/api'
import { fr } from 'date-fns/locale'
import { BookOpen, Hash, Pin } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { countTags, useKnowledge } from '../../api/knowledge'
import { messageText } from '../../message-text'
import { MessageTags } from './message-tags'
import { PinMessageDialog } from './pin-message-dialog'

type KnowledgeBaseProps = {
  communityId: string
  /** Opens a channel's thread. */
  onOpenChannel: (channelId: string) => void
  className?: string
}

/**
 * The community's knowledge base: its pinned messages, browsable by tag and filterable by text.
 * shortcut: filters in the browser over every pinned message (loaded at once); move to the
 * server-side search if a community pins thousands of messages.
 */
export function KnowledgeBase({
  communityId,
  onOpenChannel,
  className,
}: KnowledgeBaseProps) {
  const { data: entries, isLoading, isError } = useKnowledge(communityId)
  const [selectedTag, setTag] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [editing, setEditing] = useState<Message | null>(null)

  const tags = useMemo(() => countTags(entries ?? []), [entries])
  // A tag whose last message got unpinned is gone: fall back to every message.
  const tag = tags.some(([name]) => name === selectedTag) ? selectedTag : null
  const query = text.trim().toLowerCase()
  const visible = (entries ?? []).filter(
    (entry) =>
      (!tag || entry.tags.some((t) => t.name === tag)) &&
      (!query ||
        entry.text.toLowerCase().includes(query) ||
        entry.author.pseudo.toLowerCase().includes(query) ||
        entry.tags.some((t) => t.name.includes(query)))
  )

  if (isLoading) {
    return (
      <p className={cn('text-sm text-muted-foreground', className)}>
        Chargement des messages épinglés…
      </p>
    )
  }
  if (isError) {
    return (
      <p className={cn('text-sm text-destructive', className)}>
        Impossible de charger les messages épinglés. Réessayez plus tard.
      </p>
    )
  }
  if (!entries?.length) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center gap-2 rounded-md border p-8 text-center',
          className
        )}
      >
        <BookOpen className='size-8 text-muted-foreground' />
        <p className='font-medium'>Aucun message épinglé</p>
        <p className='max-w-sm text-sm text-muted-foreground'>
          Épinglez un message important depuis un canal (icône{' '}
          <Pin className='inline size-3.5' />) pour l'ajouter ici.
        </p>
      </div>
    )
  }

  return (
    <div
      className={cn(
        'flex min-h-0 flex-col gap-4 sm:flex-row sm:gap-6',
        className
      )}
    >
      <nav
        aria-label='Tags des messages épinglés'
        className='flex flex-none flex-wrap gap-1 sm:w-56 sm:flex-col sm:flex-nowrap sm:overflow-y-auto lg:w-64'
      >
        <h3 className='hidden px-2 pb-1 text-sm font-medium text-muted-foreground sm:block'>
          Tags
        </h3>
        <TagButton
          label='Tous les messages'
          count={entries.length}
          selected={tag === null}
          onClick={() => setTag(null)}
        />
        {tags.map(([name, count]) => (
          <TagButton
            key={name}
            label={`#${name}`}
            count={count}
            selected={tag === name}
            onClick={() => setTag(tag === name ? null : name)}
          />
        ))}
      </nav>

      <div className='flex min-h-0 flex-1 flex-col gap-3'>
        <Input
          type='search'
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder='Filtrer les messages épinglés…'
          aria-label='Filtrer les messages épinglés'
          className='flex-none'
        />
        {visible.length === 0 ? (
          <p className='text-sm text-muted-foreground'>
            Aucun message ne correspond.
          </p>
        ) : (
          <ul className='flex min-h-0 flex-col gap-3 overflow-y-auto pb-2'>
            {visible.map((entry) => (
              <li key={entry.id}>
                <KnowledgeCard
                  entry={entry}
                  onOpenChannel={onOpenChannel}
                  onEdit={setEditing}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      <PinMessageDialog
        communityId={communityId}
        message={editing}
        suggestions={tags.map(([name]) => name)}
        onOpenChange={(open) => !open && setEditing(null)}
      />
    </div>
  )
}

function TagButton({
  label,
  count,
  selected,
  onClick,
}: {
  label: string
  count: number
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      type='button'
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        'flex items-center justify-between gap-2 rounded-md border px-2 py-1 text-start text-sm hover:bg-accent hover:text-accent-foreground sm:border-transparent sm:py-2',
        selected && 'bg-muted font-medium'
      )}
    >
      <span className='truncate'>{label}</span>
      <span className='text-xs text-muted-foreground tabular-nums'>
        {count}
      </span>
    </button>
  )
}

function KnowledgeCard({
  entry,
  onOpenChannel,
  onEdit,
}: {
  entry: KnowledgeEntry
  onOpenChannel: (channelId: string) => void
  onEdit: (message: Message) => void
}) {
  const createdAt = new Date(entry.createdAt)
  return (
    <article className='grid gap-2 rounded-md border bg-card p-4 shadow-xs'>
      <header className='flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground'>
        <button
          type='button'
          onClick={() => onOpenChannel(entry.subGroup.id)}
          className='flex items-center gap-1 font-medium text-foreground hover:underline'
        >
          <Hash className='size-3' />
          {entry.subGroup.name}
        </button>
        <span>·</span>
        <span>{entry.author.pseudo}</span>
        <time dateTime={entry.createdAt}>
          {format(createdAt, 'd MMM yyyy', { locale: fr })}
        </time>
        <Button
          variant='ghost'
          size='sm'
          className='ms-auto h-7'
          onClick={() => onEdit(entry)}
        >
          <Pin className='fill-current' /> Modifier
        </Button>
      </header>
      <p className='text-sm wrap-break-word whitespace-pre-wrap'>
        {messageText(entry)}
      </p>
      <MessageTags tags={entry.tags} />
    </article>
  )
}
