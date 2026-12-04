import { type CommunityPreviewStats as PreviewStats } from '@/types/api'
import {
  Clock,
  type LucideIcon,
  MessageSquare,
  UserCheck,
  Users,
} from 'lucide-react'
import { cn, formatCount, formatTimeAgo, pluralize } from '@/lib/utils'
import { Separator } from '@/components/ui/separator'

type CommunityPreviewStatsProps = {
  stats: PreviewStats
  className?: string
}

/** A community's recent activity, laid out the same way on every search result so they compare at a glance. */
export function CommunityPreviewStats({
  stats,
  className,
}: CommunityPreviewStatsProps) {
  const hasActivity = stats.messageCount > 0

  return (
    <div className={cn('space-y-2', className)}>
      <Separator />
      <ul className='grid grid-cols-3 gap-2 text-xs text-muted-foreground'>
        <Stat
          icon={Users}
          value={stats.memberCount}
          label={pluralize(stats.memberCount, 'membre', 'membres')}
        />
        {hasActivity ? (
          <>
            <Stat
              icon={MessageSquare}
              value={stats.messageCount}
              label='msg / 30 j'
              srLabel={pluralize(
                stats.messageCount,
                'message sur 30 jours',
                'messages sur 30 jours'
              )}
            />
            {/* Messages from former members only: "0 actif" next to them would read as a contradiction. */}
            {stats.activeMemberCount > 0 && (
              <Stat
                icon={UserCheck}
                value={stats.activeMemberCount}
                label={pluralize(stats.activeMemberCount, 'actif', 'actifs')}
                srLabel={pluralize(
                  stats.activeMemberCount,
                  'membre actif sur 30 jours',
                  'membres actifs sur 30 jours'
                )}
              />
            )}
          </>
        ) : (
          <li className='col-span-2 flex items-center'>
            {stats.lastMessageAt
              ? 'Aucun message ces 30 derniers jours'
              : "Pas encore d'activité"}
          </li>
        )}
        {stats.lastMessageAt && (
          <li className='col-span-3 flex items-center gap-1.5'>
            <Clock aria-hidden className='size-3.5 shrink-0' />
            Dernier message {formatTimeAgo(new Date(stats.lastMessageAt))}
          </li>
        )}
      </ul>
    </div>
  )
}

type StatProps = {
  icon: LucideIcon
  value: number
  label: string
  /** Full wording read by screen readers when `label` is abbreviated. */
  srLabel?: string
}

function Stat({ icon: Icon, value, label, srLabel }: StatProps) {
  return (
    <li className='flex min-w-0 items-center gap-1.5'>
      <Icon aria-hidden className='size-3.5 shrink-0' />
      <span className='truncate'>
        <span className='font-medium text-foreground tabular-nums'>
          {formatCount(value)}
        </span>{' '}
        {srLabel ? (
          <>
            <span aria-hidden>{label}</span>
            <span className='sr-only'>{srLabel}</span>
          </>
        ) : (
          label
        )}
      </span>
    </li>
  )
}
