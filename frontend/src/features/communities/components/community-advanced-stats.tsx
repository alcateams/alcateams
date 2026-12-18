import { useState } from 'react'
import { type ActivityPeriod } from '@/types/api'
import { ChartColumn, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { useCommunityActivity } from '../api/community-activity'
import { ActivityHistogram } from './activity-histogram'

type CommunityAdvancedStatsProps = {
  communityId: string
  /** Unfold it from the start, where the user came to see the stats (the community's stats tab). */
  defaultOpen?: boolean
  className?: string
}

/**
 * "Statistiques avancées" (US-028): a histogram of the community's messages over 30 days (per
 * day), 3 or 12 months (per month). Folded by default so the search results stay compact, and
 * fetched only once unfolded.
 */
export function CommunityAdvancedStats({
  communityId,
  defaultOpen = false,
  className,
}: CommunityAdvancedStatsProps) {
  const [open, setOpen] = useState(defaultOpen)
  const [period, setPeriod] = useState<ActivityPeriod>('30d')
  const activity = useCommunityActivity(communityId, period, open)

  return (
    <Collapsible open={open} onOpenChange={setOpen} className={className}>
      <CollapsibleTrigger asChild>
        <Button
          variant='ghost'
          size='sm'
          className='h-7 px-2 text-xs text-muted-foreground'
        >
          <ChartColumn aria-hidden />
          Statistiques avancées
          <ChevronDown
            aria-hidden
            className={cn('transition-transform', open && 'rotate-180')}
          />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className='pt-2'>
        <ActivityHistogram
          activity={activity}
          period={period}
          onPeriodChange={setPeriod}
        />
      </CollapsibleContent>
    </Collapsible>
  )
}
