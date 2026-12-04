import { type MessageTag } from '@/types/api'
import { Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'

/** A message's tags; the ones a model suggested are marked as such. */
export function MessageTags({
  tags,
  className,
}: {
  tags: MessageTag[]
  className?: string
}) {
  if (tags.length === 0) return null
  return (
    <ul className={cn('flex flex-wrap gap-1', className)} aria-label='Tags'>
      {tags.map((tag) => (
        <li key={tag.name}>
          <Badge
            variant={tag.source === 'AI' ? 'outline' : 'secondary'}
            title={tag.source === 'AI' ? 'Suggéré automatiquement' : undefined}
          >
            {tag.source === 'AI' && <Sparkles aria-label='Suggéré' />}#
            {tag.name}
          </Badge>
        </li>
      ))}
    </ul>
  )
}
