import { Pencil } from 'lucide-react'

const ADMIN_REPLACED_TITLE = 'Replaced by the Administrator — the full story is in Pick History'

export function AdminReplacedPencil() {
  return (
    <span
      title={ADMIN_REPLACED_TITLE}
      aria-label={ADMIN_REPLACED_TITLE}
      className="inline-flex items-center"
    >
      <Pencil className="size-3 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
    </span>
  )
}
