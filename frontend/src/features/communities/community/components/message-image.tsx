import { useState } from 'react'
import { type MessageAttachment } from '@/types/api'
import { ImageOff } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { useMessageImage } from '../../api/message-image'

type MessageImageProps = {
  communityId: string
  subGroupId: string
  messageId: string
  attachment: MessageAttachment
  className?: string
}

/** An image shared in the thread, as a thumbnail; a click shows it full size (US-054). */
export function MessageImage({
  communityId,
  subGroupId,
  messageId,
  attachment,
  className,
}: MessageImageProps) {
  const [open, setOpen] = useState(false)
  const { data: objectUrl, isError } = useMessageImage(
    communityId,
    subGroupId,
    messageId
  )

  if (isError) {
    return (
      <div
        className={cn(
          'flex items-center gap-2 rounded-md border px-3 py-2 text-sm text-muted-foreground',
          className
        )}
      >
        <ImageOff className='size-4' /> Image indisponible ({attachment.name})
      </div>
    )
  }

  if (!objectUrl) {
    return <Skeleton className={cn('h-40 w-56 rounded-md', className)} />
  }

  return (
    <>
      <button
        type='button'
        onClick={() => setOpen(true)}
        className={cn(
          'cursor-zoom-in overflow-hidden rounded-md border shadow-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
          className
        )}
        aria-label={`Afficher ${attachment.name} en taille réelle`}
      >
        <img
          src={objectUrl}
          alt={attachment.name}
          className='max-h-60 max-w-full object-contain sm:max-w-xs'
        />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className='w-auto max-w-[95vw] p-2 sm:max-w-[95vw]'>
          <DialogTitle className='sr-only'>{attachment.name}</DialogTitle>
          <DialogDescription className='sr-only'>
            Image en taille réelle
          </DialogDescription>
          <img
            src={objectUrl}
            alt={attachment.name}
            className='max-h-[85vh] max-w-full object-contain'
          />
        </DialogContent>
      </Dialog>
    </>
  )
}
