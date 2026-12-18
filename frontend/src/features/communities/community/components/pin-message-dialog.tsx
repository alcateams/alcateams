import { useState } from 'react'
import { type Message } from '@/types/api'
import { X } from 'lucide-react'
import { toast } from 'sonner'
import { handleServerError } from '@/lib/handle-server-error'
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
import { Input } from '@/components/ui/input'
import { usePinMessage } from '../../api/knowledge'
import { messageText } from '../../message-text'

// Same limits and normalization as the server.
const MAX_TAGS = 5
const MAX_TAG_LENGTH = 30
const normalizeTag = (tag: string) =>
  tag.trim().replace(/^#+/, '').trim().toLowerCase().slice(0, MAX_TAG_LENGTH)

type PinMessageDialogProps = {
  communityId: string
  /** The message to pin or edit; `null` closes the dialog. */
  message: Message | null
  /** Tags already used in the community, offered as suggestions. */
  suggestions: string[]
  onOpenChange: (open: boolean) => void
}

/** Pins a message to the knowledge base with its tags, or edits / unpins a pinned one. */
export function PinMessageDialog({
  message,
  onOpenChange,
  ...props
}: PinMessageDialogProps) {
  return (
    <Dialog open={message !== null} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-md'>
        {message && (
          // Keyed so the form resets for each message.
          <PinMessageForm
            key={message.id}
            message={message}
            onDone={() => onOpenChange(false)}
            {...props}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function PinMessageForm({
  communityId,
  message,
  suggestions,
  onDone,
}: Omit<PinMessageDialogProps, 'message' | 'onOpenChange'> & {
  message: Message
  onDone: () => void
}) {
  const pinMessage = usePinMessage(communityId)
  const isPinned = message.pinnedAt !== null
  const [tags, setTags] = useState(() => message.tags.map((tag) => tag.name))
  const [draft, setDraft] = useState('')
  const isFull = tags.length >= MAX_TAGS

  const addTag = (raw: string) => {
    const tag = normalizeTag(raw)
    if (tag && !tags.includes(tag) && !isFull) setTags([...tags, tag])
    setDraft('')
  }

  const submit = (pinned: boolean) => {
    // A tag typed but not yet confirmed with Enter still counts.
    const pending = normalizeTag(draft)
    const finalTags =
      pending && !tags.includes(pending) && !isFull ? [...tags, pending] : tags
    pinMessage.mutate(
      { messageId: message.id, pinned, tags: pinned ? finalTags : undefined },
      {
        onSuccess: () => {
          toast.success(
            !pinned
              ? 'Message désépinglé'
              : isPinned
                ? 'Tags enregistrés'
                : 'Message épinglé'
          )
          onDone()
        },
        onError: handleServerError,
      }
    )
  }

  const unusedSuggestions = suggestions
    .filter((tag) => !tags.includes(tag))
    .slice(0, 10)

  return (
    <form
      className='grid gap-4'
      onSubmit={(event) => {
        event.preventDefault()
        submit(true)
      }}
    >
      <DialogHeader>
        <DialogTitle>
          {isPinned ? 'Message épinglé' : 'Épingler le message'}
        </DialogTitle>
        <DialogDescription>
          Les messages épinglés sont regroupés dans l'onglet « Messages épinglés
          » de la communauté. Ajoutez des tags pour les retrouver facilement.
        </DialogDescription>
      </DialogHeader>

      <blockquote className='line-clamp-4 border-s-2 ps-3 text-sm whitespace-pre-wrap text-muted-foreground'>
        {messageText(message)}
      </blockquote>

      <div className='grid gap-2'>
        <label htmlFor='pin-tags' className='text-sm font-medium'>
          Tags{' '}
          <span className='font-normal text-muted-foreground'>
            ({tags.length}/{MAX_TAGS})
          </span>
        </label>
        {tags.length > 0 && (
          <ul className='flex flex-wrap gap-1'>
            {tags.map((tag) => (
              <li key={tag}>
                <Badge variant='secondary' className='gap-0.5 pe-0.5'>
                  #{tag}
                  <button
                    type='button'
                    onClick={() => setTags(tags.filter((t) => t !== tag))}
                    className='rounded-sm p-0.5 hover:bg-background/60'
                    aria-label={`Retirer le tag ${tag}`}
                  >
                    <X className='size-3' />
                  </button>
                </Badge>
              </li>
            ))}
          </ul>
        )}
        <Input
          id='pin-tags'
          value={draft}
          disabled={isFull}
          maxLength={MAX_TAG_LENGTH + 1}
          placeholder={
            isFull ? 'Nombre maximum de tags atteint' : 'ex. ouverture, règles'
          }
          onChange={(event) => {
            // A comma confirms the tag, like Enter.
            const value = event.target.value
            if (value.endsWith(',')) addTag(value.slice(0, -1))
            else setDraft(value)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && draft.trim()) {
              event.preventDefault()
              addTag(draft)
            }
          }}
        />
        {unusedSuggestions.length > 0 && !isFull && (
          <div className='flex flex-wrap items-center gap-1 text-xs text-muted-foreground'>
            <span>Tags existants :</span>
            {unusedSuggestions.map((tag) => (
              <Badge key={tag} variant='outline' asChild>
                <button type='button' onClick={() => addTag(tag)}>
                  #{tag}
                </button>
              </Badge>
            ))}
          </div>
        )}
      </div>

      <DialogFooter>
        {isPinned && (
          <Button
            type='button'
            variant='outline'
            className='sm:me-auto'
            disabled={pinMessage.isPending}
            onClick={() => submit(false)}
          >
            Désépingler
          </Button>
        )}
        <Button type='submit' disabled={pinMessage.isPending}>
          {isPinned ? 'Enregistrer' : 'Épingler'}
        </Button>
      </DialogFooter>
    </form>
  )
}
