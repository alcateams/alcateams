import { useState } from 'react'
import {
  type ActivityGranularity,
  type ActivityPeriod,
  type ActivityPoint,
  type CommunityActivityHistory,
} from '@/types/api'
import { ChartColumn, ChevronDown } from 'lucide-react'
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { cn, formatCount, pluralize } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  ACTIVITY_PERIOD_LABELS,
  formatActivityDate,
  formatActivityTick,
} from '../activity-labels'
import { useCommunityActivity } from '../api/community-activity'

const PERIODS = Object.keys(ACTIVITY_PERIOD_LABELS) as ActivityPeriod[]
const CHART_HEIGHT = 160

type CommunityAdvancedStatsProps = {
  communityId: string
  className?: string
}

/**
 * "Statistiques avancées" (US-028): a histogram of the community's messages over 30 days (per
 * day), 3 or 12 months (per month). Folded by default so the search results stay compact, and
 * fetched only once unfolded.
 */
export function CommunityAdvancedStats({
  communityId,
  className,
}: CommunityAdvancedStatsProps) {
  const [open, setOpen] = useState(false)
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
      <CollapsibleContent className='space-y-3 pt-2'>
        <Tabs
          value={period}
          onValueChange={(value) => setPeriod(value as ActivityPeriod)}
        >
          <TabsList className='h-8'>
            {PERIODS.map((value) => (
              <TabsTrigger key={value} value={value} className='text-xs'>
                {ACTIVITY_PERIOD_LABELS[value]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        {activity.isPending ? (
          <Skeleton style={{ height: CHART_HEIGHT }} className='w-full' />
        ) : activity.isError ? (
          <p className='text-xs text-destructive'>
            Impossible de charger les statistiques.
          </p>
        ) : (
          <ActivityChart history={activity.data} />
        )}
      </CollapsibleContent>
    </Collapsible>
  )
}

function ActivityChart({ history }: { history: CommunityActivityHistory }) {
  const periodLabel = ACTIVITY_PERIOD_LABELS[history.period]

  if (history.total === 0) {
    return (
      <p className='text-xs text-muted-foreground'>
        Aucun message sur les {periodLabel}.
      </p>
    )
  }

  const summary = `${formatCount(history.total)} ${pluralize(history.total, 'message', 'messages')} sur ${periodLabel}`

  return (
    <div className='space-y-1'>
      <p className='text-xs text-muted-foreground'>{summary}</p>
      {/* Screen readers get the summary above; the bars themselves are visual only. */}
      <div aria-hidden>
        <ResponsiveContainer width='100%' height={CHART_HEIGHT}>
          <BarChart
            data={history.points}
            margin={{ top: 4, right: 0, bottom: 0, left: 0 }}
          >
            <XAxis
              dataKey='date'
              tickFormatter={(date: string) =>
                formatActivityTick(date, history.granularity)
              }
              stroke='#888888'
              fontSize={11}
              tickLine={false}
              axisLine={false}
              minTickGap={12}
            />
            <YAxis
              allowDecimals={false}
              width={28}
              stroke='#888888'
              fontSize={11}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              cursor={{ fill: 'var(--muted)' }}
              content={({ active, payload }) => (
                <ActivityTooltip
                  active={active}
                  point={payload?.[0]?.payload as ActivityPoint | undefined}
                  granularity={history.granularity}
                />
              )}
            />
            <Bar
              dataKey='count'
              fill='currentColor'
              className='text-primary'
              radius={[2, 2, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

type ActivityTooltipProps = {
  active?: boolean
  point?: ActivityPoint
  granularity: ActivityGranularity
}

function ActivityTooltip({ active, point, granularity }: ActivityTooltipProps) {
  if (!active || !point) return null

  return (
    <div className='rounded-md border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-sm'>
      <p className='font-medium first-letter:uppercase'>
        {formatActivityDate(point.date, granularity)}
      </p>
      <p className='text-muted-foreground'>
        <span className='tabular-nums'>{formatCount(point.count)}</span>{' '}
        {pluralize(point.count, 'message', 'messages')}
      </p>
    </div>
  )
}
