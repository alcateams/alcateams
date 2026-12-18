import { type KnowledgeEntry, type Message } from '@/types/api'
import { ChevronDown, Pin } from 'lucide-react'
import { pluralize } from '@/lib/utils'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { messageText } from '../../message-text'
import { MessageTags } from './message-tags'

type PinnedMessagesProps = {
  /** The channel's pinned messages. */
  entries: KnowledgeEntry[]
  onEdit: (message: Message) => void
}

/** Collapsible strip at the top of a channel listing its pinned messages (US-061). */
export function PinnedMessages({ entries, onEdit }: PinnedMessagesProps) {
  if (entries.length === 0) return null
  return (
    <Collapsible className='flex-none border-b bg-muted/40'>
      <CollapsibleTrigger className='group flex w-full items-center gap-2 px-4 py-2 text-sm font-medium hover:bg-muted'>
        <Pin className='size-4 fill-current text-primary' />
        {entries.length}{' '}
        {pluralize(entries.length, 'message épinglé', 'messages épinglés')}
        <ChevronDown className='ms-auto size-4 transition-transform group-data-[state=open]:rotate-180' />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className='flex max-h-60 flex-col gap-2 overflow-y-auto px-4 pb-3'>
          {entries.map((entry) => (
            <li key={entry.id}>
              <button
                type='button'
                onClick={() => onEdit(entry)}
                className='grid w-full gap-1 rounded-md border bg-background p-2 text-start text-sm hover:bg-accent'
              >
                <span className='text-xs text-muted-foreground'>
                  {entry.author.pseudo}
                </span>
                <span className='line-clamp-2 whitespace-pre-wrap'>
                  {messageText(entry)}
                </span>
                <MessageTags tags={entry.tags} />
              </button>
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  )
}
