import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Link2,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trash2,
  Trophy,
  UserRound,
  Users,
  X,
} from 'lucide-react'
// PROTOTYPE (throwaway) — Variant A "Guided": focused single-purpose forms,
// familiar dialogs, and a sectioned Owner settings page with a roster table.
import { useState, type FormEvent, type ReactNode } from 'react'

import { cn } from '@/lib/utils'

import type { Member, VariantProps } from './data'

export function VariantGuided(props: VariantProps) {
  const { screen } = props
  if (screen === 'invite') return <GuidedInvite {...props} />
  if (screen === 'used') return <GuidedUsed {...props} />
  if (screen === 'unknown') return <GuidedUnknown />
  if (screen === 'landing') return <GuidedLanding {...props} />
  if (screen === 'create') return <GuidedCreate {...props} />
  if (screen === 'settings') return <GuidedSettings {...props} />
  if (screen === 'picker') return <GuidedPicker {...props} />
  return <GuidedLeague {...props} />
}

function GuidedBrand({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={cn(
        'flex items-center gap-2 font-semibold tracking-tight',
        !compact && 'justify-center',
      )}
    >
      <span className="grid size-8 place-items-center rounded-lg bg-emerald-700 text-white">
        <Trophy className="size-4" />
      </span>
      <span>NFL Vibes</span>
    </div>
  )
}

function GuidedInvite({ state, actions }: VariantProps) {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-9rem)] max-w-md flex-col px-5 py-7 sm:justify-center">
      <GuidedBrand />
      <div className="bg-card mt-8 rounded-3xl border p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-full bg-emerald-50 text-emerald-700">
            <Link2 className="size-5" />
          </span>
          <div>
            <p className="text-muted-foreground text-sm">Vic invited you to</p>
            <p className="font-semibold">The Basement League</p>
          </div>
        </div>
        <h1 className="font-heading text-3xl leading-tight font-bold">
          Join <span className="text-emerald-700 dark:text-emerald-400">The Basement League</span>{' '}
          as {state.inviteName || 'Jesse'}
        </h1>
        <form
          className="mt-7"
          onSubmit={(event) => {
            event.preventDefault()
            actions.enterFromInvite()
          }}
        >
          <label htmlFor="guided-invite-name" className="text-sm font-medium">
            Your display name
          </label>
          <input
            id="guided-invite-name"
            autoFocus
            value={state.inviteName}
            onChange={(event) => actions.setInviteName(event.target.value)}
            className="bg-background mt-2 h-12 w-full rounded-xl border px-4 text-base outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
          />
          <button
            type="submit"
            disabled={!state.inviteName.trim()}
            className="mt-5 flex h-13 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3.5 font-semibold text-white hover:bg-emerald-800 disabled:opacity-40"
          >
            Enter League <ArrowRight className="size-4" />
          </button>
        </form>
        <p className="text-muted-foreground mt-5 text-center text-xs leading-relaxed">
          This personal Invite Link binds this browser to your Player. No password, no typed code.
        </p>
      </div>
    </main>
  )
}

function GuidedUsed({ actions }: VariantProps) {
  return (
    <GuidedMessage
      icon={<Check className="size-6" />}
      eyebrow="Invite Link already opened"
      title="This invite has already been used"
      body="If this isn't the browser you used before, ask Vic, the League's Owner, to re-issue your Invite Link. Your Picks and Record will stay intact."
    >
      <div className="bg-muted/40 mt-6 rounded-xl border border-dashed p-4 text-left">
        <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          Same-browser case
        </p>
        <p className="mt-1 text-sm">
          Already own this Player here? You never stop on this screen — you go straight in.
        </p>
        <button
          type="button"
          onClick={actions.enterUsedOwn}
          className="mt-3 text-sm font-semibold text-emerald-700 underline underline-offset-4 dark:text-emerald-400"
        >
          Preview the straight-in case →
        </button>
      </div>
    </GuidedMessage>
  )
}

function GuidedUnknown() {
  return (
    <GuidedMessage
      icon={<X className="size-6" />}
      eyebrow="Invite Link"
      title="Invite not found"
      body="Check that you opened the whole link, or ask your League's Owner to send your Invite Link again."
    />
  )
}

function GuidedMessage({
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
    <main className="mx-auto flex min-h-[calc(100vh-9rem)] max-w-md flex-col px-5 py-7 sm:justify-center">
      <GuidedBrand />
      <div className="bg-card mt-8 rounded-3xl border p-7 text-center shadow-sm">
        <span className="bg-muted text-muted-foreground mx-auto grid size-12 place-items-center rounded-full">
          {icon}
        </span>
        <p className="text-muted-foreground mt-5 text-xs font-semibold tracking-[0.16em] uppercase">
          {eyebrow}
        </p>
        <h1 className="font-heading mt-2 text-3xl font-bold">{title}</h1>
        <p className="text-muted-foreground mt-4 text-sm leading-relaxed">{body}</p>
        {children}
      </div>
    </main>
  )
}

function GuidedLanding({ actions }: VariantProps) {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-9rem)] max-w-xl flex-col justify-center px-5 py-10 text-center">
      <GuidedBrand />
      <h1 className="font-heading mt-10 text-4xl font-bold tracking-tight sm:text-5xl">
        Your League starts here.
      </h1>
      <p className="text-muted-foreground mx-auto mt-4 max-w-md">
        Pick NFL winners with your friends, rank the League, and ride every take into the playoffs.
      </p>
      <button
        type="button"
        onClick={() => actions.go('create')}
        className="mx-auto mt-8 flex w-full max-w-sm items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-4 font-semibold text-white hover:bg-emerald-800"
      >
        Create a League <ArrowRight className="size-4" />
      </button>
      <div className="mx-auto mt-8 max-w-sm border-t pt-6">
        <p className="font-medium">Already have a League?</p>
        <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
          Ask your League's Owner for your personal Invite Link. There is no code to type.
        </p>
      </div>
    </main>
  )
}

function GuidedCreate({ state, actions }: VariantProps) {
  return (
    <main className="mx-auto max-w-lg px-5 py-10 sm:py-16">
      <GuidedBrand compact />
      <div className="mt-10">
        <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">New League</p>
        <h1 className="font-heading mt-2 text-4xl font-bold">Create a League</h1>
        <p className="text-muted-foreground mt-3">
          Two names and you're in. You can invite everyone else afterward.
        </p>
      </div>
      <form
        className="bg-card mt-8 rounded-2xl border p-6 shadow-sm"
        onSubmit={(event) => {
          event.preventDefault()
          actions.createLeague()
        }}
      >
        <GuidedField
          id="guided-owner-name"
          label="Your display name"
          value={state.newOwnerName}
          onChange={actions.setNewOwnerName}
          placeholder="Vic"
        />
        <div className="mt-5">
          <GuidedField
            id="guided-league-name"
            label="League name"
            value={state.newLeagueName}
            onChange={actions.setNewLeagueName}
            placeholder="The Basement League"
          />
        </div>
        <div className="bg-muted/60 mt-6 flex gap-3 rounded-xl p-4 text-sm">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-emerald-700" />
          <p>
            You'll land inside as the <strong>Owner and Player #1</strong>. Add friends from League
            settings.
          </p>
        </div>
        <button
          type="submit"
          disabled={!state.newOwnerName.trim() || !state.newLeagueName.trim()}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3.5 font-semibold text-white hover:bg-emerald-800 disabled:opacity-40"
        >
          Create & enter League <ArrowRight className="size-4" />
        </button>
      </form>
    </main>
  )
}

function GuidedField({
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
    <label htmlFor={id} className="block text-sm font-medium">
      {label}
      <input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="bg-background mt-2 h-12 w-full rounded-xl border px-4 text-base font-normal outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
      />
    </label>
  )
}

function GuidedHeader({ state, actions, settings = false }: VariantProps & { settings?: boolean }) {
  return (
    <header className="bg-card border-b">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <GuidedBrand compact />
        <nav className="text-muted-foreground ml-5 hidden items-center gap-5 text-sm md:flex">
          <button
            type="button"
            onClick={() => actions.go('league')}
            className={cn(!settings && 'font-semibold text-foreground')}
          >
            Picks
          </button>
          <span>Leaderboard</span>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <label className="relative">
            <span className="sr-only">Switch League</span>
            <select
              value={state.currentLeagueId}
              onChange={(event) => actions.selectLeague(event.target.value)}
              className="bg-background h-9 max-w-40 appearance-none rounded-lg border py-0 pr-8 pl-3 text-xs font-medium sm:max-w-52"
            >
              {state.leagues.map((league) => (
                <option key={league.id} value={league.id}>
                  {league.name}
                </option>
              ))}
            </select>
            <ChevronDown className="text-muted-foreground pointer-events-none absolute top-2.5 right-2 size-4" />
          </label>
          {state.viewerIsOwner && (
            <button
              type="button"
              aria-label="League settings"
              onClick={() => actions.go('settings')}
              className={cn(
                'rounded-lg p-2 text-muted-foreground hover:bg-muted',
                settings && 'bg-muted text-foreground',
              )}
            >
              <Settings className="size-4" />
            </button>
          )}
          <span className="hidden text-sm font-medium sm:inline">{state.viewerName}</span>
          <span className="grid size-8 place-items-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">
            {state.viewerName.slice(0, 2).toUpperCase()}
          </span>
        </div>
      </div>
    </header>
  )
}

function GuidedSettings(props: VariantProps) {
  const { state, actions } = props
  const [section, setSection] = useState<'roster' | 'rename' | 'danger'>('roster')
  const [adding, setAdding] = useState(false)
  const [newName, setNewName] = useState('')
  const [remove, setRemove] = useState<Member | null>(null)
  const [leagueName, setLeagueName] = useState(state.currentLeagueName)
  const [deleteName, setDeleteName] = useState('')

  const add = (event: FormEvent) => {
    event.preventDefault()
    actions.addPlayer(newName)
    setNewName('')
    setAdding(false)
  }

  return (
    <div className="bg-muted/20 min-h-[calc(100vh-9rem)]">
      <GuidedHeader {...props} settings />
      <main className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 md:grid-cols-[190px_1fr]">
        <aside>
          <p className="text-muted-foreground px-3 text-xs font-semibold tracking-wider uppercase">
            League settings
          </p>
          <nav className="mt-3 flex gap-1 overflow-auto md:flex-col">
            {[
              { key: 'roster', label: 'Players & invites', icon: Users },
              { key: 'rename', label: 'Rename League', icon: Settings },
              { key: 'danger', label: 'Delete League', icon: Trash2 },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setSection(item.key as typeof section)}
                className={cn(
                  'flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm',
                  section === item.key
                    ? 'bg-card font-semibold shadow-sm'
                    : 'text-muted-foreground hover:bg-muted',
                  item.key === 'danger' && 'text-red-700',
                )}
              >
                <item.icon className="size-4" /> {item.label}
              </button>
            ))}
          </nav>
        </aside>
        <section className="min-w-0">
          {section === 'roster' && (
            <>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="font-heading text-3xl font-bold">Players & invites</h1>
                  <p className="text-muted-foreground mt-1 text-sm">
                    Every Player enters through their own Invite Link.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAdding(true)}
                  className="flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white"
                >
                  <Plus className="size-4" /> Add Player
                </button>
              </div>
              {adding && (
                <form
                  onSubmit={add}
                  className="bg-card mt-5 flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-end"
                >
                  <div className="flex-1">
                    <GuidedField
                      id="guided-add-name"
                      label="Player's display name"
                      value={newName}
                      onChange={setNewName}
                      placeholder="Friend's name"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!newName.trim()}
                    className="rounded-lg bg-emerald-700 px-4 py-3 text-sm font-semibold text-white disabled:opacity-40"
                  >
                    Create Invite Link
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdding(false)}
                    className="text-muted-foreground rounded-lg px-3 py-3 text-sm"
                  >
                    Cancel
                  </button>
                </form>
              )}
              <div className="bg-card mt-5 overflow-hidden rounded-xl border shadow-sm">
                <div className="bg-muted/40 text-muted-foreground hidden grid-cols-[1fr_120px_240px_42px] gap-3 border-b px-5 py-3 text-xs font-semibold tracking-wide uppercase md:grid">
                  <span>Player</span>
                  <span>Invite state</span>
                  <span>Invite Link</span>
                  <span />
                </div>
                {state.members.map((member) => (
                  <div
                    key={member.id}
                    className="grid gap-3 border-b px-4 py-4 last:border-0 md:grid-cols-[1fr_120px_240px_42px] md:items-center md:px-5"
                  >
                    <div className="flex items-center gap-3">
                      <span className="bg-muted grid size-9 place-items-center rounded-full text-xs font-bold">
                        {member.name.slice(0, 2).toUpperCase()}
                      </span>
                      <div>
                        <p className="font-medium">{member.name}</p>
                        <p className="text-muted-foreground text-xs">{member.role}</p>
                      </div>
                    </div>
                    <GuidedStatus member={member} />
                    <div className="flex flex-wrap items-center gap-2">
                      {member.role === 'Owner' ? (
                        <span className="text-muted-foreground text-xs">
                          Live identity · this browser
                        </span>
                      ) : (
                        <>
                          {member.status === 'awaiting' && (
                            <GuidedSmallButton
                              onClick={() => actions.copyInvite(member)}
                              icon={<Copy className="size-3.5" />}
                              label="Copy link"
                              primary
                            />
                          )}
                          <GuidedSmallButton
                            onClick={() => actions.reissueInvite(member)}
                            icon={<RefreshCw className="size-3.5" />}
                            label="Re-issue"
                          />
                        </>
                      )}
                    </div>
                    <div className="flex justify-end md:block">
                      {member.role !== 'Owner' && (
                        <button
                          type="button"
                          aria-label={`Remove ${member.name}`}
                          onClick={() => setRemove(member)}
                          className="text-muted-foreground rounded-lg p-2 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-muted-foreground mt-4 text-xs leading-relaxed">
                Re-issue rescues a Player's fresh browser without changing their User, Picks or
                Record. Removing a Player is permanent.
              </p>
            </>
          )}
          {section === 'rename' && (
            <div className="bg-card max-w-xl rounded-xl border p-6 shadow-sm">
              <h1 className="font-heading text-3xl font-bold">Rename League</h1>
              <p className="text-muted-foreground mt-2 text-sm">
                One live name, everywhere. No uniqueness rule or rename history.
              </p>
              <form
                className="mt-6"
                onSubmit={(event) => {
                  event.preventDefault()
                  actions.renameLeague(leagueName)
                }}
              >
                <GuidedField
                  id="guided-rename"
                  label="League name"
                  value={leagueName}
                  onChange={setLeagueName}
                  placeholder="League name"
                />
                <button
                  type="submit"
                  disabled={!leagueName.trim() || leagueName.trim() === state.currentLeagueName}
                  className="mt-5 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
                >
                  Save name
                </button>
              </form>
            </div>
          )}
          {section === 'danger' && (
            <div className="bg-card max-w-2xl rounded-xl border border-red-200 shadow-sm">
              <div className="p-6">
                <h1 className="font-heading text-3xl font-bold text-red-800">Delete League</h1>
                <p className="text-muted-foreground mt-3 text-sm leading-relaxed">
                  This permanently deletes <strong>{state.currentLeagueName}</strong>, all of its
                  Players, and all of their Picks and Records. NFL Games and Game Results are not
                  affected.
                </p>
              </div>
              <form
                className="border-t border-red-100 bg-red-50/60 p-6"
                onSubmit={(event) => {
                  event.preventDefault()
                  actions.deleteLeague()
                }}
              >
                <GuidedField
                  id="guided-delete"
                  label={`Type “${state.currentLeagueName}” to confirm`}
                  value={deleteName}
                  onChange={setDeleteName}
                  placeholder={state.currentLeagueName}
                />
                <button
                  type="submit"
                  disabled={deleteName !== state.currentLeagueName}
                  className="mt-5 rounded-lg bg-red-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
                >
                  Delete this League forever
                </button>
              </form>
            </div>
          )}
        </section>
      </main>
      {remove && (
        <div
          className="fixed inset-0 z-[75] grid place-items-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="guided-remove-title"
        >
          <div className="bg-card w-full max-w-md rounded-2xl p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <span className="grid size-10 place-items-center rounded-full bg-red-100 text-red-700">
                <Trash2 className="size-5" />
              </span>
              <button type="button" aria-label="Close" onClick={() => setRemove(null)}>
                <X className="size-5" />
              </button>
            </div>
            <h2 id="guided-remove-title" className="font-heading mt-4 text-2xl font-bold">
              Remove {remove.name}?
            </h2>
            <p className="text-muted-foreground mt-3 text-sm leading-relaxed">
              This permanently removes {remove.name} from {state.currentLeagueName}.{' '}
              <strong className="text-foreground">Their Picks and Record go too.</strong> This
              cannot be undone.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setRemove(null)}
                className="rounded-lg border px-4 py-2.5 text-sm font-medium"
              >
                Keep Player
              </button>
              <button
                type="button"
                onClick={() => {
                  actions.removeMember(remove.id)
                  setRemove(null)
                }}
                className="rounded-lg bg-red-700 px-4 py-2.5 text-sm font-semibold text-white"
              >
                Remove {remove.name}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function GuidedStatus({ member }: { member: Member }) {
  if (member.role === 'Owner')
    return (
      <span className="w-fit rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
        Owner
      </span>
    )
  return (
    <span
      className={cn(
        'w-fit rounded-full px-2.5 py-1 text-xs font-semibold',
        member.status === 'entered' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-900',
      )}
    >
      {member.status === 'entered' ? 'Entered' : 'Awaiting'}
    </span>
  )
}

function GuidedSmallButton({
  onClick,
  icon,
  label,
  primary = false,
}: {
  onClick: () => void
  icon: ReactNode
  label: string
  primary?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium',
        primary ? 'border-emerald-700 bg-emerald-700 text-white' : 'bg-background hover:bg-muted',
      )}
    >
      {icon}
      {label}
    </button>
  )
}

function GuidedPicker({ state, actions }: VariantProps) {
  return (
    <div className="bg-muted/20 min-h-[calc(100vh-9rem)]">
      <header className="bg-card border-b">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
          <GuidedBrand compact />
          <div className="flex items-center gap-2 text-sm">
            <UserRound className="size-4" /> Vic
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-10">
        <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
          This browser · Vic
        </p>
        <h1 className="font-heading mt-2 text-4xl font-bold">Choose your League</h1>
        <p className="text-muted-foreground mt-2">
          Your Picks, Players and Records stay separate in each League.
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {state.leagues.map((league) => (
            <button
              key={league.id}
              type="button"
              onClick={() => actions.selectLeague(league.id)}
              className="group bg-card rounded-2xl border p-6 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-700 hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <span className="grid size-11 place-items-center rounded-xl bg-emerald-100 text-emerald-800">
                  <Trophy className="size-5" />
                </span>
                <ArrowRight className="text-muted-foreground size-5 transition group-hover:translate-x-1 group-hover:text-emerald-700" />
              </div>
              <h2 className="font-heading mt-6 text-2xl font-bold">{league.name}</h2>
              <p className="text-muted-foreground mt-2 text-sm">{league.detail}</p>
              <div className="mt-5 flex gap-2 text-xs">
                <span className="bg-muted rounded-full px-2.5 py-1 font-medium">{league.role}</span>
                <span className="bg-muted rounded-full px-2.5 py-1">
                  {league.playerCount} Players
                </span>
              </div>
            </button>
          ))}
          <button
            type="button"
            onClick={() => actions.go('create')}
            className="text-muted-foreground flex min-h-56 flex-col items-center justify-center rounded-2xl border border-dashed bg-transparent p-6 hover:border-emerald-700 hover:text-emerald-700 dark:hover:text-emerald-400"
          >
            <Plus className="size-6" />
            <span className="mt-3 font-semibold">Create another League</span>
          </button>
        </div>
      </main>
    </div>
  )
}

function GuidedLeague(props: VariantProps) {
  const { state, actions } = props
  return (
    <div className="bg-muted/20 min-h-[calc(100vh-9rem)]">
      <GuidedHeader {...props} />
      <main className="mx-auto max-w-6xl px-5 py-8">
        <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
          Week 12 · 2026 Season
        </p>
        <h1 className="font-heading mt-1 text-4xl font-bold">{state.currentLeagueName}</h1>
        <p className="text-muted-foreground mt-2">
          Welcome, {state.viewerName}.{' '}
          {state.viewerIsOwner ? 'You own this League.' : 'Your Player is bound to this browser.'}
        </p>
        <div className="mt-8 grid gap-5 md:grid-cols-[1.5fr_1fr]">
          <section className="bg-card rounded-2xl border p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-muted-foreground text-sm">Thursday 1:00 PM ET Lock</p>
                <h2 className="font-heading mt-1 text-2xl font-bold">Make your Week 12 Picks</h2>
              </div>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
                12 of 16 picked
              </span>
            </div>
            <div className="bg-muted mt-6 h-2 rounded-full">
              <div className="h-2 w-3/4 rounded-full bg-emerald-700" />
            </div>
            <button
              type="button"
              className="mt-6 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white"
            >
              Review your Picks <ArrowRight className="ml-1 inline size-4" />
            </button>
          </section>
          <aside className="bg-card rounded-2xl border p-6 shadow-sm">
            <p className="text-muted-foreground text-sm">League snapshot</p>
            <div className="mt-4 flex items-center gap-3">
              <Users className="size-5 text-emerald-700" />
              <span className="font-medium">{state.members.length || 5} Players</span>
            </div>
            {state.viewerIsOwner && (
              <button
                type="button"
                onClick={() => actions.go('settings')}
                className="mt-5 flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400"
              >
                <Settings className="size-4" /> Manage Players & invites
              </button>
            )}
          </aside>
        </div>
      </main>
    </div>
  )
}
