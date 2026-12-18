import {
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
  useRef,
  useState,
} from 'react'
import { ImagePlus, Send } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import {
  ACCEPTED_IMAGE_TYPES,
  MAX_IMAGE_SIZE,
} from '../../api/channel-messages'

// Mirrors the API's limit.
const MAX_MESSAGE_LENGTH = 4000

type MessageComposerProps = {
  channelName: string
  /** `restore` puts the text back in the composer, e.g. when sending fails. */
  onSend: (text: string, restore: () => void) => void
  /** Shares an image picked from the user's device. */
  onSendImage: (file: File) => void
  /** While an image is being sent, picking another one is disabled. */
  isSendingImage?: boolean
  className?: string
}

export function MessageComposer({
  channelName,
  onSend,
  onSendImage,
  isSendingImage = false,
  className,
}: MessageComposerProps) {
  const [text, setText] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

  const handleImagePicked = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // Reset so picking the same file again still triggers a change.
    event.target.value = ''
    if (!file) return
    // Checked server-side too; this spares a pointless upload.
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      toast.error('Format non pris en charge : JPEG, PNG, GIF ou WebP.')
      return
    }
    if (file.size > MAX_IMAGE_SIZE) {
      toast.error("L'image dépasse la taille maximale de 10 Mo.")
      return
    }
    onSendImage(file)
  }
  const canSend = text.trim().length > 0

  const submit = () => {
    if (!canSend) return
    const sent = text.trim()
    setText('')
    onSend(sent, () => setText(sent))
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    submit()
  }

  // Enter sends; Shift+Enter inserts a line break. Ignore Enter while an IME is composing.
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault()
      submit()
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={cn('flex items-end gap-2', className)}
    >
      <input
        ref={fileInput}
        type='file'
        accept={ACCEPTED_IMAGE_TYPES.join(',')}
        onChange={handleImagePicked}
        className='hidden'
      />
      <Button
        type='button'
        variant='ghost'
        size='icon'
        onClick={() => fileInput.current?.click()}
        disabled={isSendingImage}
        aria-label='Envoyer une image'
        title='Envoyer une image'
      >
        <ImagePlus className={cn(isSendingImage && 'animate-pulse')} />
      </Button>
      <label className='flex-1'>
        <span className='sr-only'>Message</span>
        <Textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={`Écrire dans ${channelName}…`}
          maxLength={MAX_MESSAGE_LENGTH}
          rows={1}
          className='max-h-40 min-h-10 resize-none'
        />
      </label>
      <Button
        type='submit'
        size='icon'
        disabled={!canSend}
        aria-label='Envoyer'
      >
        <Send />
      </Button>
    </form>
  )
}
