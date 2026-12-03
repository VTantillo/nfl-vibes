import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  Copy,
  Link2,
  Plus,
  RefreshCw,
  Settings2,
  Shield,
  Trash2,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react'
// PROTOTYPE (throwaway) — Variant B "Workflow": a stepped creation flow,
// split Invite Link screen, and a master/detail roster with inline confirmations.
import { useState, type FormEvent } from 'react'

import { cn } from '@/lib/utils'

import type { Member, VariantProps } from './data'

export function VariantWorkflow(props: VariantProps) {
  const { screen } = props
  if (screen === 'invite') return <WorkflowInvite {...props} />
  if (screen === 'used') return <WorkflowLinkState {...props} kind="used" />
  if (screen === 'unknown') return <WorkflowLinkState {...props} kind="unknown" />
  if (screen === 'landing') return <WorkflowLanding {...props} />
  if (screen === 'create') return <WorkflowCreate {...props} />
  if (screen === 'settings') return <WorkflowSettings {...props} />
  if (screen === 'picker') return <WorkflowPicker {...props} />
  return <WorkflowLeague {...props} />
}

function WorkflowMark() {
  return (
    <div className="flex items-center gap-2 text-sm font-bold tracking-[0.18em] uppercase">
      <span className="grid size-8 rotate-3 place-items-center rounded bg-lime-300 text-emerald-950">
        <Trophy className="size-4" />
      </span>
      NFL Vibes
    </div>
  )
}

function WorkflowInvite({ state, actions }: VariantProps) {
  return (
    <main className="bg-emerald-950 lg:grid lg:min-h-[calc(100vh-4rem)] lg:grid-cols-[0.85fr_1.15fr]">
      <section className="relative overflow-hidden px-6 py-8 text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <WorkflowMark />
        <div className="mt-12 lg:mt-0">
          <p className="text-sm font-semibold tracking-[0.2em] text-lime-300 uppercase">
            Your next huddle
          </p>
          <h1 className="font-heading mt-3 max-w-lg text-5xl leading-[1.05] font-bold">
            The Basement League
          </h1>
          <div className="mt-8 flex items-center gap-3 text-emerald-100">
            <span className="grid size-10 place-items-center rounded-full border border-emerald-700 bg-emerald-900 font-bold">
              V
            </span>
            <div>
              <p className="font-semibold text-white">Vic</p>
              <p className="text-sm">League Owner</p>
            </div>
          </div>
        </div>
        <p className="mt-10 hidden max-w-sm text-sm leading-relaxed text-emerald-200 lg:block">
          Five friends. One leaderboard. Every NFL Sunday has something riding on it.
        </p>
      </section>
      <section className="bg-background rounded-t-3xl px-6 py-8 lg:rounded-none lg:px-16 lg:py-14">
        <div className="mx-auto flex h-full max-w-lg flex-col">
          <div className="flex items-center gap-3 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <span className="grid size-6 place-items-center rounded-full bg-emerald-100">1</span>
            <span>Confirm your Player</span>
            <span className="bg-border h-px flex-1" />
            <span className="text-muted-foreground">One step</span>
          </div>
          <div className="my-auto py-10">
            <p className="text-muted-foreground text-sm">
              Join <strong className="text-foreground">The Basement League</strong> as
            </p>
            <label htmlFor="workflow-invite-name" className="sr-only">
              Your display name
            </label>
            <input
              id="workflow-invite-name"
              autoFocus
              value={state.inviteName}
              onChange={(event) => actions.setInviteName(event.target.value)}
              className="font-heading mt-3 w-full border-0 border-b-2 border-emerald-800 bg-transparent px-0 py-3 text-5xl font-bold outline-none focus:border-lime-500"
            />
            <p className="text-muted-foreground mt-4 text-sm leading-relaxed">
              Your display name is pre-filled from Vic's invite. Change it if you like — this is how
              the League will see you.
            </p>
            <div className="mt-8 flex gap-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-950">
              <Shield className="mt-0.5 size-5 shrink-0" />
              <p>
                This link is personal to <strong>{state.inviteName || 'your Player'}</strong>.
                Entering binds this browser; there is no password or typed code.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={actions.enterFromInvite}
            disabled={!state.inviteName.trim()}
            className="flex w-full items-center justify-between rounded-xl bg-emerald-950 px-6 py-4 font-semibold text-white hover:bg-emerald-900 disabled:opacity-40"
          >
            Enter League <ArrowRight className="size-5" />
          </button>
        </div>
      </section>
    </main>
  )
}

function WorkflowLinkState({ kind, actions }: VariantProps & { kind: 'used' | 'unknown' }) {
  const used = kind === 'used'
  return (
    <main className="min-h-[calc(100vh-9rem)] bg-emerald-950 px-5 py-8 text-white">
      <div className="mx-auto max-w-4xl">
        <WorkflowMark />
        <div className="mt-16 grid gap-10 md:grid-cols-[0.7fr_1.3fr]">
          <div>
            <span className="grid size-16 place-items-center rounded-2xl bg-emerald-900 text-lime-300">
              {used ? <CheckCircle2 className="size-8" /> : <Link2 className="size-8" />}
            </span>
            <p className="mt-6 text-sm tracking-[0.18em] text-emerald-300 uppercase">Invite Link</p>
            <h1 className="font-heading mt-2 text-4xl font-bold">
              {used ? 'Already used.' : 'Not found.'}
            </h1>
          </div>
          <div className="rounded-2xl bg-white p-6 text-emerald-950 sm:p-8">
            <h2 className="text-xl font-bold">
              {used ? 'This Invite Link has done its job.' : "We can't find that invite."}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-emerald-800">
              {used
                ? "A personal Invite Link is consumed the first time it opens. If you're on a different browser, your next step is simple:"
                : 'The link may be incomplete or no longer current. Your next step:'}
            </p>
            <ol className="mt-6 space-y-4">
              <li className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-emerald-100 text-sm font-bold">
                  1
                </span>
                <p className="text-sm">
                  Ask <strong>Vic, the League's Owner</strong>, to{' '}
                  {used ? 're-issue your Invite Link' : 'send your current Invite Link'}.
                </p>
              </li>
              <li className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-emerald-100 text-sm font-bold">
                  2
                </span>
                <p className="text-sm">
                  Open the new link here.{' '}
                  {used
                    ? 'Your existing Player, Picks and Record stay intact.'
                    : "You'll confirm your display name and enter."}
                </p>
              </li>
            </ol>
            {used && (
              <div className="mt-7 border-t pt-5">
                <p className="text-xs text-emerald-700">
                  Already own this Player on this browser? The link skips this screen entirely.
                </p>
                <button
                  type="button"
                  onClick={actions.enterUsedOwn}
                  className="mt-2 flex items-center gap-2 text-sm font-bold text-emerald-900"
                >
                  Preview straight into the League <ArrowRight className="size-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  )
}

function WorkflowLanding({ actions }: VariantProps) {
  return (
    <main className="bg-background min-h-[calc(100vh-9rem)]">
      <div className="border-b bg-emerald-950 px-5 py-7 text-white">
        <div className="mx-auto max-w-5xl">
          <WorkflowMark />
          <h1 className="font-heading mt-10 max-w-xl text-4xl font-bold sm:text-5xl">
            One browser. Two ways into the huddle.
          </h1>
        </div>
      </div>
      <div className="mx-auto grid max-w-5xl md:grid-cols-2">
        <section className="border-b px-6 py-10 md:border-r md:border-b-0 md:py-14">
          <span className="text-xs font-bold tracking-[0.18em] text-emerald-800 uppercase dark:text-emerald-400">
            Path 01 · Start something
          </span>
          <h2 className="font-heading mt-4 text-3xl font-bold">Create a League</h2>
          <p className="text-muted-foreground mt-3 text-sm leading-relaxed">
            Name yourself and your League. You'll enter immediately as its Owner and Player #1.
          </p>
          <button
            type="button"
            onClick={() => actions.go('create')}
            className="mt-8 flex w-full items-center justify-between rounded-xl bg-emerald-950 px-5 py-4 font-semibold text-white"
          >
            Start a League <ArrowRight className="size-4" />
          </button>
        </section>
        <section className="bg-muted/30 px-6 py-10 md:py-14">
          <span className="text-xs font-bold tracking-[0.18em] text-emerald-800 uppercase dark:text-emerald-400">
            Path 02 · Join your friends
          </span>
          <h2 className="font-heading mt-4 text-3xl font-bold">Use your Invite Link</h2>
          <p className="text-muted-foreground mt-3 text-sm leading-relaxed">
            Ask your League's Owner for the personal Invite Link they made for you. Open it on this
            browser and confirm your name.
          </p>
          <div className="text-muted-foreground mt-8 rounded-xl border border-dashed p-4 text-sm">
            <Link2 className="mr-2 inline size-4 text-emerald-700 dark:text-emerald-400" />
            No Invite Link yet? Your Owner can create one. There is no typed code.
          </div>
        </section>
      </div>
    </main>
  )
}

function WorkflowCreate({ state, actions }: VariantProps) {
  const [step, setStep] = useState<1 | 2>(1)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (step === 1) setStep(2)
    else actions.createLeague()
  }
  return (
    <main className="bg-muted/30 min-h-[calc(100vh-9rem)]">
      <header className="bg-background border-b px-5 py-5">
        <div className="mx-auto max-w-5xl">
          <WorkflowMark />
        </div>
      </header>
      <div className="mx-auto grid max-w-5xl gap-10 px-5 py-10 md:grid-cols-[230px_1fr] md:py-14">
        <aside>
          <p className="text-xs font-bold tracking-[0.18em] text-emerald-800 uppercase dark:text-emerald-400">
            Create a League
          </p>
          <ol className="mt-6 flex gap-5 md:flex-col">
            {[
              { n: 1, label: 'Your identity' },
              { n: 2, label: 'Your League' },
            ].map((item) => (
              <li key={item.n} className="flex items-center gap-3">
                <span
                  className={cn(
                    'grid size-8 place-items-center rounded-full border-2 text-sm font-bold',
                    step >= item.n
                      ? 'border-emerald-800 bg-emerald-800 text-white'
                      : 'border-border text-muted-foreground',
                  )}
                >
                  {step > item.n ? <Check className="size-4" /> : item.n}
                </span>
                <span
                  className={cn('text-sm', step === item.n ? 'font-bold' : 'text-muted-foreground')}
                >
                  {item.label}
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-10 hidden rounded-xl bg-emerald-50 p-4 text-xs leading-relaxed text-emerald-900 md:block">
            <Shield className="mb-2 size-5" />
            <strong>Owner + Player #1</strong>
            <p className="mt-1">
              Both are created together. Week state comes from the NFL catalog, not another form.
            </p>
          </div>
        </aside>
        <section className="bg-card rounded-2xl border p-6 shadow-sm sm:p-9">
          <p className="text-muted-foreground text-sm">Step {step} of 2</p>
          <h1 className="font-heading mt-2 text-4xl font-bold">
            {step === 1 ? 'First, who are you?' : 'Now, name the huddle.'}
          </h1>
          <p className="text-muted-foreground mt-3 text-sm">
            {step === 1
              ? 'This display name follows you across Leagues and can change later.'
              : 'Make it familiar to your friends. You can rename it at any time.'}
          </p>
          <form onSubmit={submit} className="mt-10">
            {step === 1 ? (
              <WorkflowInput
                id="workflow-owner"
                label="Your display name"
                value={state.newOwnerName}
                onChange={actions.setNewOwnerName}
                placeholder="Vic"
              />
            ) : (
              <WorkflowInput
                id="workflow-new-league"
                label="League name"
                value={state.newLeagueName}
                onChange={actions.setNewLeagueName}
                placeholder="The Basement League"
              />
            )}
            <div className="bg-muted/50 mt-8 rounded-xl p-4 text-sm">
              <span className="text-muted-foreground">{step === 1 ? 'Next' : 'Finish'}</span>
              <p className="mt-1 font-semibold">
                {step === 1
                  ? 'Name your League'
                  : `${state.newOwnerName || 'You'} enters ${state.newLeagueName || 'your League'} as Owner + Player #1`}
              </p>
            </div>
            <div className="mt-8 flex items-center justify-between gap-3">
              {step === 2 ? (
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-muted-foreground flex items-center gap-2 px-3 py-3 text-sm font-semibold"
                >
                  <ArrowLeft className="size-4" /> Back
                </button>
              ) : (
                <span />
              )}
              <button
                type="submit"
                disabled={step === 1 ? !state.newOwnerName.trim() : !state.newLeagueName.trim()}
                className="flex items-center gap-2 rounded-xl bg-emerald-950 px-6 py-3.5 font-semibold text-white disabled:opacity-40"
              >
                {step === 1 ? 'Continue' : 'Create & enter League'}
                <ArrowRight className="size-4" />
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  )
}

function WorkflowInput({
  id,
  label,
  value,
  onChange,
  placeholder,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  placeholder: string
}) {
  return (
    <label htmlFor={id} className="block text-sm font-semibold">
      {label}
      <input
        id={id}
        autoFocus
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="bg-background mt-3 w-full rounded-xl border px-4 py-4 text-xl font-normal outline-none focus:border-emerald-800 focus:ring-2 focus:ring-emerald-800/15"
      />
    </label>
  )
}

function WorkflowHeader({
  state,
  actions,
  settings = false,
}: VariantProps & { settings?: boolean }) {
  return (
    <header className="bg-emerald-950 text-white">
      <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
        <WorkflowMark />
        <div className="ml-2 flex items-center gap-1 rounded-lg bg-emerald-900 p-1 text-xs">
          <button
            type="button"
            onClick={() => actions.go('league')}
            className={cn('rounded px-3 py-1.5', !settings && 'bg-white text-emerald-950')}
          >
            Week 12
          </button>
          <span className="hidden px-3 py-1.5 text-emerald-200 sm:inline">Leaderboard</span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <select
            aria-label="Switch League"
            value={state.currentLeagueId}
            onChange={(event) => actions.selectLeague(event.target.value)}
            className="max-w-40 rounded-lg border border-emerald-700 bg-emerald-900 px-2 py-2 text-xs text-white sm:max-w-56"
          >
            {state.leagues.map((league) => (
              <option key={league.id} value={league.id}>
                {league.name}
              </option>
            ))}
          </select>
          {state.viewerIsOwner && (
            <button
              type="button"
              onClick={() => actions.go('settings')}
              aria-label="League settings"
              className={cn(
                'rounded-lg p-2 text-emerald-200 hover:bg-emerald-900',
                settings && 'bg-lime-300 text-emerald-950',
              )}
            >
              <Settings2 className="size-4" />
            </button>
          )}
          <span className="grid size-8 place-items-center rounded-full bg-lime-300 text-xs font-black text-emerald-950">
            {state.viewerName.slice(0, 2).toUpperCase()}
          </span>
        </div>
      </div>
    </header>
  )
}

function WorkflowSettings(props: VariantProps) {
  const { state, actions } = props
  const [tab, setTab] = useState<'roster' | 'league' | 'danger'>('roster')
  const [selectedId, setSelectedId] = useState('jesse')
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [adding, setAdding] = useState(false)
  const [newName, setNewName] = useState('')
  const [leagueName, setLeagueName] = useState(state.currentLeagueName)
  const [deleteName, setDeleteName] = useState('')
  const selected = state.members.find((member) => member.id === selectedId) ?? state.members[0]

  return (
    <div className="bg-muted/20 min-h-[calc(100vh-9rem)]">
      <WorkflowHeader {...props} settings />
      <div className="bg-card border-b">
        <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-auto px-4 py-3 sm:px-6">
          <span className="mr-4 text-sm font-bold">League settings</span>
          {(['roster', 'league', 'danger'] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setTab(item)}
              className={cn(
                'rounded-lg px-4 py-2 text-sm capitalize',
                tab === item
                  ? 'bg-emerald-100 font-bold text-emerald-950'
                  : 'text-muted-foreground',
                item === 'danger' && 'text-red-700',
              )}
            >
              {item === 'league' ? 'League details' : item}
            </button>
          ))}
        </div>
      </div>
      {tab === 'roster' && (
        <main className="mx-auto grid max-w-7xl gap-5 px-4 py-6 sm:px-6 lg:grid-cols-[340px_1fr]">
          <section className="bg-card overflow-hidden rounded-2xl border">
            <div className="flex items-center justify-between border-b p-4">
              <div>
                <h1 className="font-bold">Roster workflow</h1>
                <p className="text-muted-foreground text-xs">
                  {state.members.length} Players · Vic is Owner
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdding(!adding)}
                className="rounded-lg bg-emerald-950 p-2 text-white"
                aria-label="Add Player"
              >
                <Plus className="size-4" />
              </button>
            </div>
            {adding && (
              <form
                className="flex gap-2 border-b bg-emerald-50 p-3"
                onSubmit={(event) => {
                  event.preventDefault()
                  actions.addPlayer(newName)
                  setNewName('')
                  setAdding(false)
                }}
              >
                <input
                  autoFocus
                  aria-label="New Player display name"
                  value={newName}
                  onChange={(event) => setNewName(event.target.value)}
                  placeholder="Friend's name"
                  className="min-w-0 flex-1 rounded-lg border bg-white px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={!newName.trim()}
                  className="rounded-lg bg-emerald-950 px-3 text-xs font-bold text-white disabled:opacity-40"
                >
                  Add
                </button>
              </form>
            )}
            <div>
              {state.members.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(member.id)
                    setConfirmRemove(false)
                  }}
                  className={cn(
                    'flex w-full items-center gap-3 border-b px-4 py-4 text-left last:border-0',
                    selected?.id === member.id ? 'bg-emerald-50' : 'hover:bg-muted/40',
                  )}
                >
                  <span
                    className={cn(
                      'grid size-9 place-items-center rounded-full text-xs font-bold',
                      member.role === 'Owner' ? 'bg-emerald-950 text-white' : 'bg-muted',
                    )}
                  >
                    {member.name.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{member.name}</span>
                    <span className="text-muted-foreground text-xs">
                      {member.role} · {member.status === 'entered' ? 'Entered' : 'Awaiting entry'}
                    </span>
                  </span>
                  <ChevronRight className="text-muted-foreground size-4" />
                </button>
              ))}
            </div>
          </section>
          {selected && (
            <section className="bg-card rounded-2xl border p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold tracking-[0.16em] text-emerald-800 uppercase dark:text-emerald-400">
                    Player detail
                  </p>
                  <h2 className="font-heading mt-2 text-4xl font-bold">{selected.name}</h2>
                  <p className="text-muted-foreground mt-1 text-sm">
                    {selected.role} in {state.currentLeagueName}
                  </p>
                </div>
                <WorkflowStatus member={selected} />
              </div>
              <div className="mt-8 border-l-2 border-emerald-100 pl-6">
                <div className="relative pb-7">
                  <span className="absolute top-0 -left-[31px] grid size-4 place-items-center rounded-full bg-emerald-800 text-white">
                    <Check className="size-3" />
                  </span>
                  <p className="text-sm font-semibold">Player created</p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    {selected.role === 'Owner'
                      ? 'Seeded as the live Owner identity'
                      : 'Pre-created with the backfill cast'}
                  </p>
                </div>
                <div className="relative">
                  <span
                    className={cn(
                      'absolute -left-[31px] top-0 grid size-4 place-items-center rounded-full',
                      selected.status === 'entered'
                        ? 'bg-emerald-800 text-white'
                        : 'bg-amber-200 text-amber-900',
                    )}
                  >
                    {selected.status === 'entered' ? (
                      <Check className="size-3" />
                    ) : (
                      <Circle className="size-2" />
                    )}
                  </span>
                  <p className="text-sm font-semibold">
                    {selected.status === 'entered'
                      ? 'Invite Link opened'
                      : 'Waiting for Invite Link to open'}
                  </p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    {selected.status === 'entered'
                      ? 'This Player is bound to a User'
                      : 'The placeholder carries a personal invite token'}
                  </p>
                </div>
              </div>
              {selected.role === 'Owner' ? (
                <div className="bg-muted/50 text-muted-foreground mt-8 rounded-xl p-4 text-sm">
                  Vic is already in on this browser. The Owner cannot be removed and ownership
                  cannot transfer.
                </div>
              ) : (
                <>
                  <div className="bg-muted/20 mt-8 rounded-xl border p-5">
                    <div className="flex items-center gap-2 text-sm font-bold">
                      <Link2 className="size-4 text-emerald-700 dark:text-emerald-400" />
                      Personal Invite Link
                    </div>
                    <p className="text-muted-foreground mt-2 text-xs leading-relaxed">
                      {selected.status === 'entered'
                        ? 'Re-issue only when this Player needs to bind a fresh browser. It does not create a duplicate Player or erase history.'
                        : 'Copy and send only to this person. Re-issuing invalidates the older link.'}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {selected.status === 'awaiting' && (
                        <button
                          type="button"
                          onClick={() => actions.copyInvite(selected)}
                          className="flex items-center gap-2 rounded-lg bg-emerald-950 px-4 py-2.5 text-sm font-semibold text-white"
                        >
                          <Copy className="size-4" />
                          Copy Invite Link
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => actions.reissueInvite(selected)}
                        className="flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold"
                      >
                        <RefreshCw className="size-4" />
                        Re-issue
                      </button>
                    </div>
                  </div>
                  <div className="mt-6 border-t pt-5">
                    {!confirmRemove ? (
                      <button
                        type="button"
                        onClick={() => setConfirmRemove(true)}
                        className="flex items-center gap-2 text-sm font-semibold text-red-700"
                      >
                        <Trash2 className="size-4" />
                        Remove {selected.name}
                      </button>
                    ) : (
                      <div className="rounded-xl border border-red-200 bg-red-50 p-5">
                        <h3 className="font-bold text-red-900">
                          Remove {selected.name} and delete their history?
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-red-900">
                          This hard-deletes the Player.{' '}
                          <strong>Their Picks and Record go too, permanently.</strong> There is no
                          undo.
                        </p>
                        <div className="mt-4 flex flex-wrap justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmRemove(false)}
                            className="rounded-lg border border-red-200 bg-white px-4 py-2 text-sm"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              actions.removeMember(selected.id)
                              setConfirmRemove(false)
                            }}
                            className="rounded-lg bg-red-700 px-4 py-2 text-sm font-bold text-white"
                          >
                            Yes, remove permanently
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </section>
          )}
        </main>
      )}
      {tab === 'league' && (
        <main className="mx-auto max-w-3xl px-5 py-10">
          <p className="text-xs font-bold tracking-[0.16em] text-emerald-800 uppercase dark:text-emerald-400">
            League details
          </p>
          <h1 className="font-heading mt-2 text-4xl font-bold">One live name.</h1>
          <p className="text-muted-foreground mt-3 text-sm">
            Rename freely. Every screen picks up the same name immediately; no history is kept.
          </p>
          <form
            className="bg-card mt-8 rounded-2xl border p-6"
            onSubmit={(event) => {
              event.preventDefault()
              actions.renameLeague(leagueName)
            }}
          >
            <WorkflowInput
              id="workflow-rename"
              label="League name"
              value={leagueName}
              onChange={setLeagueName}
              placeholder="League name"
            />
            <button
              type="submit"
              disabled={!leagueName.trim() || leagueName.trim() === state.currentLeagueName}
              className="mt-6 rounded-xl bg-emerald-950 px-5 py-3 text-sm font-bold text-white disabled:opacity-40"
            >
              Save League name
            </button>
          </form>
        </main>
      )}
      {tab === 'danger' && (
        <main className="mx-auto max-w-3xl px-5 py-10">
          <div className="bg-card rounded-2xl border-2 border-red-200 p-6 sm:p-8">
            <span className="grid size-11 place-items-center rounded-xl bg-red-100 text-red-700">
              <Trash2 className="size-5" />
            </span>
            <h1 className="font-heading mt-5 text-4xl font-bold text-red-900">
              The last step is permanent.
            </h1>
            <p className="text-muted-foreground mt-4 text-sm leading-relaxed">
              Deleting <strong>{state.currentLeagueName}</strong> deletes every Player in it and all
              of their Picks and Records. Global NFL Games and Game Results stay untouched.
            </p>
            <form
              className="mt-8"
              onSubmit={(event) => {
                event.preventDefault()
                actions.deleteLeague()
              }}
            >
              <WorkflowInput
                id="workflow-delete"
                label={`Type “${state.currentLeagueName}” to unlock deletion`}
                value={deleteName}
                onChange={setDeleteName}
                placeholder={state.currentLeagueName}
              />
              <button
                type="submit"
                disabled={deleteName !== state.currentLeagueName}
                className="mt-6 rounded-xl bg-red-700 px-5 py-3 text-sm font-bold text-white disabled:opacity-40"
              >
                Delete League and all its history
              </button>
            </form>
          </div>
        </main>
      )}
    </div>
  )
}

function WorkflowStatus({ member }: { member: Member }) {
  return (
    <span
      className={cn(
        'rounded-lg px-3 py-2 text-xs font-bold uppercase tracking-wide',
        member.role === 'Owner'
          ? 'bg-emerald-950 text-white'
          : member.status === 'entered'
            ? 'bg-blue-100 text-blue-900'
            : 'bg-amber-100 text-amber-900',
      )}
    >
      {member.role === 'Owner'
        ? 'Live Owner'
        : member.status === 'entered'
          ? 'Entered'
          : 'Awaiting'}
    </span>
  )
}

function WorkflowPicker({ state, actions }: VariantProps) {
  return (
    <main className="min-h-[calc(100vh-9rem)] bg-emerald-950 px-5 py-8 text-white">
      <div className="mx-auto max-w-4xl">
        <WorkflowMark />
        <div className="mt-12 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold tracking-[0.18em] text-lime-300 uppercase">
              Vic · this browser
            </p>
            <h1 className="font-heading mt-2 text-4xl font-bold">Where are we picking?</h1>
          </div>
          <button
            type="button"
            onClick={() => actions.go('create')}
            className="flex items-center gap-2 rounded-xl border border-emerald-700 px-4 py-2.5 text-sm font-semibold"
          >
            <Plus className="size-4" />
            New League
          </button>
        </div>
        <div className="mt-8 space-y-3">
          {state.leagues.map((league, index) => (
            <button
              key={league.id}
              type="button"
              onClick={() => actions.selectLeague(league.id)}
              className="group grid w-full gap-4 rounded-2xl bg-white p-5 text-left text-emerald-950 transition hover:bg-lime-50 sm:grid-cols-[60px_1fr_auto] sm:items-center sm:p-6"
            >
              <span className="font-heading text-4xl font-bold text-emerald-300">0{index + 1}</span>
              <span>
                <span className="font-heading block text-2xl font-bold">{league.name}</span>
                <span className="mt-1 block text-sm text-emerald-700">{league.detail}</span>
              </span>
              <span className="flex items-center gap-4">
                <span className="text-left text-xs">
                  <strong className="block text-sm">{league.role}</strong>
                  {league.playerCount} Players
                </span>
                <span className="grid size-10 place-items-center rounded-full bg-emerald-950 text-white transition group-hover:translate-x-1">
                  <ArrowRight className="size-4" />
                </span>
              </span>
            </button>
          ))}
        </div>
        <p className="mt-6 text-center text-xs text-emerald-300">
          One League opens directly when it is your only one. Two or more meet here.
        </p>
      </div>
    </main>
  )
}

function WorkflowLeague(props: VariantProps) {
  const { state, actions } = props
  return (
    <div className="bg-muted/20 min-h-[calc(100vh-9rem)]">
      <WorkflowHeader {...props} />
      <main className="mx-auto max-w-7xl px-5 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-emerald-800 uppercase dark:text-emerald-400">
              {state.currentLeagueName}
            </p>
            <h1 className="font-heading mt-2 text-4xl font-bold">
              Hey {state.viewerName}, Week 12 is open.
            </h1>
          </div>
          <span className="rounded-full bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900">
            Locks Thursday 1:00 PM ET
          </span>
        </div>
        <div className="mt-8 grid gap-5 lg:grid-cols-[1fr_300px]">
          <section className="bg-card rounded-2xl border p-6">
            <div className="flex items-center gap-3">
              {[
                { label: 'Enter League', done: true },
                { label: 'Make Picks', done: false },
                { label: 'Climb leaderboard', done: false },
              ].map((item, index) => (
                <div key={item.label} className="flex flex-1 items-center gap-2">
                  <span
                    className={cn(
                      'grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold',
                      item.done ? 'bg-emerald-800 text-white' : 'bg-muted',
                    )}
                  >
                    {item.done ? <Check className="size-4" /> : index + 1}
                  </span>
                  <span className="hidden text-xs font-semibold sm:inline">{item.label}</span>
                  {index < 2 && <span className="bg-border h-px flex-1" />}
                </div>
              ))}
            </div>
            <div className="mt-10">
              <p className="text-muted-foreground text-sm">Your Week 12 progress</p>
              <div className="mt-2 flex items-end justify-between">
                <h2 className="font-heading text-5xl font-bold">
                  12<span className="text-muted-foreground text-2xl"> / 16</span>
                </h2>
                <span className="text-muted-foreground text-sm">4 Games left blank</span>
              </div>
              <button
                type="button"
                className="mt-7 flex w-full items-center justify-between rounded-xl bg-emerald-950 px-5 py-4 font-semibold text-white"
              >
                Continue your Picks <ArrowRight className="size-4" />
              </button>
            </div>
          </section>
          <aside className="rounded-2xl bg-emerald-950 p-6 text-white">
            <Users className="size-6 text-lime-300" />
            <h2 className="font-heading mt-4 text-2xl font-bold">{state.currentLeagueName}</h2>
            <p className="mt-2 text-sm text-emerald-200">
              {state.viewerIsOwner ? 'You are the Owner.' : 'You are a Player here.'}
            </p>
            {state.viewerIsOwner && (
              <button
                type="button"
                onClick={() => actions.go('settings')}
                className="mt-6 flex items-center gap-2 text-sm font-semibold text-lime-300"
              >
                <UserPlus className="size-4" />
                Players & Invite Links
              </button>
            )}
          </aside>
        </div>
      </main>
    </div>
  )
}
