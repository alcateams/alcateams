import { type SnippetPart } from '@/types/api'

export function Snippet({
  parts,
  className = 'text-sm',
}: {
  parts: SnippetPart[]
  className?: string
}) {
  return (
    <p className={`${className} break-words whitespace-pre-wrap`}>
      {parts.map((part, index) =>
        part.highlighted ? (
          <mark
            key={index}
            className='rounded-sm bg-yellow-200 px-0.5 text-foreground dark:bg-yellow-500/40'
          >
            {part.text}
          </mark>
        ) : (
          <span key={index}>{part.text}</span>
        )
      )}
    </p>
  )
}
