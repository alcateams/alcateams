import { type UseQueryResult } from '@tanstack/react-query'
import {
  type ActivityGranularity,
  type ActivityPeriod,
  type ActivityPoint,
  type CommunityActivityHistory,
} from '@/types/api'
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatCount, pluralize } from '@/lib/utils'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  ACTIVITY_PERIOD_LABELS,
  formatActivityDate,
  formatActivityTick,
} from '../activity-labels'

const PERIODS = Object.keys(ACTIVITY_PERIOD_LABELS) as ActivityPeriod[]
const CHART_HEIGHT = 160

type ActivityHistogramProps = {
  /** The history query of the selected period (a community's or one member's). */
  activity: UseQueryResult<CommunityActivityHistory>
  period: ActivityPeriod
  onPeriodChange: (period: ActivityPeriod) => void
}

/**
 * Message histogram with its period tabs (30 days per day, 3 or 12 months per month), shared by
 * the community's "statistiques avancées" (US-028) and a member's profile.
 */
export function ActivityHistogram({
  activity,
  period,
  onPeriodChange,
}: ActivityHistogramProps) {
  return (
    <div className='space-y-3'>
      <Tabs
        value={period}
        onValueChange={(value) => onPeriodChange(value as ActivityPeriod)}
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
    </div>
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
