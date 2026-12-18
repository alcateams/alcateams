import {
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
  useRef,
  useState,
} from 'react'
import {
  FileText,
  ImageIcon,
  ImagePlus,
  Paperclip,
  Send,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import {
  DISPLAYABLE_IMAGE_TYPES,
  formatFileSize,
  isDisplayableImage,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENT_SIZE_MB,
} from '../../attachments'

// Mirrors the API's limit.
const MAX_MESSAGE_LENGTH = 4000

type MessageComposerProps = {
  channelName: string
  /** `restore` puts the text and file back in the composer, e.g. when sending fails. */
  onSend: (text: string, file: File | null, restore: () => void) => void
  className?: string
}

export function MessageComposer({
  channelName,
  onSend,
  className,
}: MessageComposerProps) {
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  // The image button (US-054) only offers images; both buttons attach the file the same way.
  const imageInput = useRef<HTMLInputElement>(null)
  // A file alone is a valid message (US-053).
  const canSend = text.trim().length > 0 || file !== null

  const submit = () => {
    if (!canSend) return
    const sentText = text.trim()
    const sentFile = file
    setText('')
    setFile(null)
    onSend(sentText, sentFile, () => {
      setText(sentText)
      setFile(sentFile)
    })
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

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0]
    // Reset the input so picking the same file again still fires `change`.
    event.target.value = ''
    if (!picked) return
    if (
      event.target === imageInput.current &&
      !isDisplayableImage(picked.type)
    ) {
      toast.error(
        `« ${picked.name} » n'est pas une image JPEG, PNG, GIF ou WebP`
      )
      return
    }
    if (picked.size > MAX_ATTACHMENT_BYTES) {
      toast.error(
        `« ${picked.name} » dépasse la taille maximale autorisée (${MAX_ATTACHMENT_SIZE_MB} Mo)`
      )
      return
    }
    setFile(picked)
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={cn('flex flex-col gap-2', className)}
    >
      {file && (
        <div className='flex items-center gap-2 self-start rounded-md border bg-muted/50 px-2 py-1 text-sm'>
          {isDisplayableImage(file.type) ? (
            <ImageIcon className='size-4 shrink-0 text-muted-foreground' />
          ) : (
            <FileText className='size-4 shrink-0 text-muted-foreground' />
          )}
          <span className='max-w-60 truncate font-medium'>{file.name}</span>
          <span className='text-xs text-muted-foreground'>
            {formatFileSize(file.size)}
          </span>
          <Button
            type='button'
            variant='ghost'
            size='icon'
            className='size-6'
            onClick={() => setFile(null)}
            aria-label={`Retirer ${file.name}`}
          >
            <X className='size-3.5' />
          </Button>
        </div>
      )}
      <div className='flex items-end gap-2'>
        <input
          ref={fileInput}
          type='file'
          className='hidden'
          onChange={handleFileChange}
          aria-hidden
          tabIndex={-1}
        />
        <Button
          type='button'
          variant='ghost'
          size='icon'
          onClick={() => fileInput.current?.click()}
          aria-label='Joindre un fichier'
          title={`Joindre un fichier (${MAX_ATTACHMENT_SIZE_MB} Mo max.)`}
        >
          <Paperclip />
        </Button>
        <input
          ref={imageInput}
          type='file'
          accept={DISPLAYABLE_IMAGE_TYPES.join(',')}
          className='hidden'
          onChange={handleFileChange}
          aria-hidden
          tabIndex={-1}
        />
        <Button
          type='button'
          variant='ghost'
          size='icon'
          onClick={() => imageInput.current?.click()}
          aria-label='Envoyer une image'
          title={`Envoyer une image : JPEG, PNG, GIF ou WebP (${MAX_ATTACHMENT_SIZE_MB} Mo max.)`}
        >
          <ImagePlus />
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
      </div>
    </form>
  )
}
