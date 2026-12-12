'use client'

import { Button } from '@ui-sdk/react/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { ArrowRight, Check, Link2, Trophy, X } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'

import type { JoinRenderState, JoinSubmitResponse } from '@/lib/join-handlers'

export interface InviteEntryViewProps {
  state: JoinRenderState
  onSubmit: (displayName: string) => Promise<JoinSubmitResponse>
  onEntered?: (leagueId: string) => void
}

function BrandMark() {
  return (
    <div className="text-foreground flex items-center justify-center gap-2.5 text-sm font-semibold tracking-tight">
      <span className="bg-primary text-primary-foreground grid size-8 place-items-center">
        <Trophy className="size-4" aria-hidden="true" />
      </span>
      <span>NFL Vibes</span>
    </div>
  )
}

function InviteMessageCard({
  icon,
  eyebrow,
  title,
  body,
  children,
}: {
  icon: ReactNode
  eyebrow: string
  title: string
  body: string
  children?: ReactNode
}) {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col px-5 py-8 sm:justify-center">
      <BrandMark />
      <section className="border-border bg-card text-card-foreground mt-8 border p-6 text-center sm:p-8">
        <span className="bg-muted text-foreground mx-auto grid size-12 place-items-center">
          {icon}
        </span>
        <p className="text-muted-foreground mt-5 font-mono text-xs font-semibold tracking-[0.16em] uppercase">
          {eyebrow}
        </p>
        <h1 className="text-foreground mt-2 text-2xl font-black tracking-tight uppercase sm:text-3xl">
          {title}
        </h1>
        <p className="text-muted-foreground mt-4 text-sm leading-relaxed">{body}</p>
        {children}
      </section>
    </main>
  )
}

export function InviteEntryView({ state, onSubmit, onEntered }: InviteEntryViewProps) {
  const [viewState, setViewState] = useState<JoinRenderState>(state)
  const [displayName, setDisplayName] = useState(state.status === 'fresh' ? state.displayName : '')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [alreadyPlayer, setAlreadyPlayer] = useState<{
    leagueId: string
    leagueName: string
  } | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (viewState.status === 'used') {
    return (
      <InviteMessageCard
        icon={<Check className="size-6" aria-hidden="true" />}
        eyebrow="Invite Link already opened"
        title="This invite has already been used"
        body={`If this isn't the browser you used before, ask ${viewState.ownerName} to re-issue your Invite Link. Your Picks and Record will stay intact.`}
      />
    )
  }

  if (viewState.status === 'not_found') {
    return (
      <InviteMessageCard
        icon={<X className="size-6" aria-hidden="true" />}
        eyebrow="Invite Link"
        title="Invite not found"
        body="Check that you opened the whole link, or ask your League's Owner to send your Invite Link again."
      />
    )
  }

  const trimmed = displayName.trim()

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    if (!trimmed) {
      setFieldError('Enter a display name.')
      return
    }

    setSubmitting(true)
    setFieldError(null)
    setAlreadyPlayer(null)

    try {
      const result = await onSubmit(trimmed)
      switch (result.status) {
        case 'entered':
          onEntered?.(result.leagueId)
          return
        case 'invalid_name':
          setFieldError(result.message)
          return
        case 'used':
          setViewState({
            status: 'used',
            leagueName: result.leagueName,
            ownerName: result.ownerName,
          })
          return
        case 'not_found':
          setViewState({ status: 'not_found' })
          return
        case 'already_player':
          setAlreadyPlayer({
            leagueId: result.leagueId,
            leagueName: result.leagueName,
          })
          return
        default: {
          const exhaustive: never = result
          throw new Error(`Unhandled invite status: ${String(exhaustive)}`)
        }
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col px-5 py-8 sm:justify-center">
      <BrandMark />
      <section className="border-border bg-card text-card-foreground mt-8 border p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <span className="bg-muted text-foreground grid size-11 shrink-0 place-items-center">
            <Link2 className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-muted-foreground text-sm">{viewState.ownerName} invited you to</p>
            <p className="text-foreground truncate font-semibold">{viewState.leagueName}</p>
          </div>
        </div>

        <h1 className="text-foreground text-2xl leading-tight font-black tracking-tight uppercase sm:text-3xl">
          Join {viewState.leagueName} as {trimmed || viewState.displayName}
        </h1>

        <form className="mt-7 space-y-5" onSubmit={handleSubmit} noValidate>
          <Field name="displayName" invalid={fieldError ? true : undefined}>
            <FieldLabel className="text-foreground block text-sm font-medium">
              Your display name
            </FieldLabel>
            <Input
              value={displayName}
              onValueChange={(value) => {
                setDisplayName(value)
                if (fieldError) setFieldError(null)
              }}
              required
              maxLength={60}
              autoComplete="name"
              autoFocus
              className="border-input bg-background text-foreground focus-visible:border-ring focus-visible:ring-ring mt-2 h-12 w-full border px-4 text-base outline-none focus-visible:ring-2"
            />
            <FieldDescription className="text-muted-foreground mt-2 text-xs leading-relaxed">
              Shown on the League leaderboard and Pick History.
            </FieldDescription>
            <FieldError match="valueMissing" className="text-destructive mt-2 text-sm font-medium">
              Enter a display name.
            </FieldError>
            {fieldError && (
              <FieldError match className="text-destructive mt-2 text-sm font-medium">
                {fieldError}
              </FieldError>
            )}
          </Field>

          {alreadyPlayer && (
            <div
              role="alert"
              className="border-destructive/40 bg-destructive/10 text-foreground border p-3 text-sm"
            >
              This browser already belongs to a Player in {alreadyPlayer.leagueName}.{' '}
              <a
                href={`/leagues/${alreadyPlayer.leagueId}`}
                className="font-semibold underline underline-offset-4"
              >
                Open your League
              </a>
            </div>
          )}

          <Button
            type="submit"
            disabled={submitting}
            focusableWhenDisabled
            className="bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:outline-ring flex h-12 w-full items-center justify-center gap-2 px-5 text-sm font-semibold tracking-wide uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 data-disabled:opacity-60"
          >
            <span>{submitting ? 'Entering…' : 'Enter League'}</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </form>

        <p className="text-muted-foreground mt-5 text-center text-xs leading-relaxed">
          This personal Invite Link binds this browser to your Player. No password, no typed code.
        </p>
      </section>
    </main>
  )
}
