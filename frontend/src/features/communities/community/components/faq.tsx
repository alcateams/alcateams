import { useState } from 'react'
import { type FaqEntry } from '@/types/api'
import { ChevronDown, CircleHelp, Pencil, Plus, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { handleServerError } from '@/lib/handle-server-error'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { useDeleteFaqEntry, useFaq, useSaveFaqEntry } from '../../api/faq'

// Same limits as the server.
const MAX_QUESTION_LENGTH = 300
const MAX_ANSWER_LENGTH = 5000

type FaqProps = {
  communityId: string
  /** Moderators and co-moderators write the FAQ; members only read it. */
  canEdit: boolean
  className?: string
}

/** The community's FAQ: question/answer pairs written by its moderators. */
export function Faq({ communityId, canEdit, className }: FaqProps) {
  const { data: entries, isLoading, isError } = useFaq(communityId)
  const [text, setText] = useState('')
  // `null`: closed; `'new'`: adding an entry.
  const [editing, setEditing] = useState<FaqEntry | 'new' | null>(null)

  const query = text.trim().toLowerCase()
  const visible = (entries ?? []).filter(
    (entry) =>
      !query ||
      entry.question.toLowerCase().includes(query) ||
      entry.answer.toLowerCase().includes(query)
  )

  if (isLoading) {
    return (
      <p className={cn('text-sm text-muted-foreground', className)}>
        Chargement de la FAQ…
      </p>
    )
  }
  if (isError) {
    return (
      <p className={cn('text-sm text-destructive', className)}>
        Impossible de charger la FAQ. Réessayez plus tard.
      </p>
    )
  }

  const dialog = (
    <FaqEntryDialog
      communityId={communityId}
      entry={editing}
      onOpenChange={(open) => !open && setEditing(null)}
    />
  )

  if (!entries?.length) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center gap-2 rounded-md border p-8 text-center',
          className
        )}
      >
        <CircleHelp className='size-8 text-muted-foreground' />
        <p className='font-medium'>La FAQ est vide</p>
        <p className='max-w-sm text-sm text-muted-foreground'>
          {canEdit
            ? 'Ajoutez les questions qui reviennent souvent, avec leur réponse.'
            : 'Les modérateurs n’ont pas encore ajouté de question.'}
        </p>
        {canEdit && (
          <Button className='mt-2' onClick={() => setEditing('new')}>
            <Plus /> Ajouter une question
          </Button>
        )}
        {dialog}
      </div>
    )
  }

  return (
    <div className={cn('flex min-h-0 flex-col gap-3', className)}>
      <div className='flex flex-none gap-2'>
        <Input
          type='search'
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder='Rechercher dans la FAQ…'
          aria-label='Rechercher dans la FAQ'
        />
        {canEdit && (
          <Button onClick={() => setEditing('new')}>
            <Plus /> <span className='hidden sm:inline'>Ajouter</span>
          </Button>
        )}
      </div>
      {visible.length === 0 ? (
        <p className='text-sm text-muted-foreground'>
          Aucune question ne correspond.
        </p>
      ) : (
        <ul className='flex min-h-0 flex-col gap-2 overflow-y-auto pb-2'>
          {visible.map((entry) => (
            <li key={entry.id}>
              <FaqItem
                entry={entry}
                onEdit={canEdit ? () => setEditing(entry) : undefined}
              />
            </li>
          ))}
        </ul>
      )}
      {dialog}
    </div>
  )
}

function FaqItem({ entry, onEdit }: { entry: FaqEntry; onEdit?: () => void }) {
  return (
    <Collapsible className='group rounded-md border bg-card shadow-xs'>
      <div className='flex items-center gap-1 pe-2'>
        <CollapsibleTrigger className='flex flex-1 items-center gap-2 p-4 text-start font-medium'>
          <ChevronDown className='size-4 shrink-0 transition-transform group-data-[state=open]:rotate-180' />
          <span className='wrap-break-word'>{entry.question}</span>
        </CollapsibleTrigger>
        {entry.source === 'AI' && (
          <Badge variant='outline' className='gap-1'>
            <Sparkles className='size-3' /> IA
          </Badge>
        )}
        {onEdit && (
          <Button
            variant='ghost'
            size='icon'
            className='size-8'
            onClick={onEdit}
            aria-label={`Modifier « ${entry.question} »`}
          >
            <Pencil />
          </Button>
        )}
      </div>
      <CollapsibleContent className='px-4 ps-10 pb-4 text-sm wrap-break-word whitespace-pre-wrap text-muted-foreground'>
        {entry.answer}
      </CollapsibleContent>
    </Collapsible>
  )
}

function FaqEntryDialog({
  communityId,
  entry,
  onOpenChange,
}: {
  communityId: string
  entry: FaqEntry | 'new' | null
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={entry !== null} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-lg'>
        {entry && (
          // Keyed so the form resets for each entry.
          <FaqEntryForm
            key={entry === 'new' ? 'new' : entry.id}
            communityId={communityId}
            entry={entry === 'new' ? null : entry}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function FaqEntryForm({
  communityId,
  entry,
  onDone,
}: {
  communityId: string
  /** `null` to add a new entry. */
  entry: FaqEntry | null
  onDone: () => void
}) {
  const save = useSaveFaqEntry(communityId)
  const remove = useDeleteFaqEntry(communityId)
  const [question, setQuestion] = useState(entry?.question ?? '')
  const [answer, setAnswer] = useState(entry?.answer ?? '')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const isPending = save.isPending || remove.isPending

  return (
    <form
      className='grid gap-4'
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate(
          { id: entry?.id, question, answer },
          {
            onSuccess: () => {
              toast.success(entry ? 'Question modifiée' : 'Question ajoutée')
              onDone()
            },
            onError: handleServerError,
          }
        )
      }}
    >
      <DialogHeader>
        <DialogTitle>
          {entry ? 'Modifier la question' : 'Ajouter une question'}
        </DialogTitle>
        <DialogDescription>
          Les membres retrouvent la FAQ dans l'onglet du même nom.
        </DialogDescription>
      </DialogHeader>

      <div className='grid gap-2'>
        <label htmlFor='faq-question' className='text-sm font-medium'>
          Question
        </label>
        <Input
          id='faq-question'
          value={question}
          required
          maxLength={MAX_QUESTION_LENGTH}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder='ex. Comment rejoindre un tournoi ?'
        />
      </div>
      <div className='grid gap-2'>
        <label htmlFor='faq-answer' className='text-sm font-medium'>
          Réponse
        </label>
        <Textarea
          id='faq-answer'
          value={answer}
          required
          rows={6}
          maxLength={MAX_ANSWER_LENGTH}
          onChange={(event) => setAnswer(event.target.value)}
        />
      </div>

      <DialogFooter>
        {entry && (
          <Button
            type='button'
            variant='outline'
            className='sm:me-auto'
            disabled={isPending}
            onClick={() => setConfirmDelete(true)}
          >
            Supprimer
          </Button>
        )}
        <Button
          type='submit'
          disabled={isPending || !question.trim() || !answer.trim()}
        >
          Enregistrer
        </Button>
      </DialogFooter>

      {entry && (
        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title='Supprimer cette question ?'
          desc={`« ${entry.question} » sera retirée de la FAQ.`}
          cancelBtnText='Annuler'
          confirmText='Supprimer'
          destructive
          isLoading={remove.isPending}
          handleConfirm={() =>
            remove.mutate(entry.id, {
              onSuccess: () => {
                toast.success('Question supprimée')
                setConfirmDelete(false)
                onDone()
              },
              onError: handleServerError,
            })
          }
        />
      )}
    </form>
  )
}
