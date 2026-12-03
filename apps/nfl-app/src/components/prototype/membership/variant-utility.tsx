import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Copy,
  Plus,
  RefreshCw,
  Settings,
  Trash2,
  Trophy,
} from 'lucide-react'
// PROTOTYPE (throwaway) — Variant C "Utility": type-led entry, compact
// operations tables, inline confirmations, and no decorative cards or wizard.
import { useState, type ReactNode } from 'react'

import { cn } from '@/lib/utils'

import type { Member, VariantProps } from './data'

export function VariantUtility(props: VariantProps) {
  const { screen } = props
  if (screen === 'invite') return <UtilityInvite {...props} />
  if (screen === 'used') return <UtilityLinkState {...props} unknown={false} />
  if (screen === 'unknown') return <UtilityLinkState {...props} unknown />
  if (screen === 'landing') return <UtilityLanding {...props} />
  if (screen === 'create') return <UtilityCreate {...props} />
  if (screen === 'settings') return <UtilitySettings {...props} />
  if (screen === 'picker') return <UtilityPicker {...props} />
  return <UtilityLeague {...props} />
}

function UtilityWordmark() {
  return (
    <div className="flex items-center gap-2 font-mono text-sm font-black tracking-[-0.04em]">
      <Trophy className="size-4" />
      NFL/VIBES
    </div>
  )
}

function UtilityInvite({ state, actions }: VariantProps) {
  return (
    <main className="flex min-h-[calc(100vh-9rem)] flex-col bg-stone-100 px-5 py-5 text-stone-950 sm:px-8">
      <div className="flex items-center justify-between border-b border-stone-950 pb-4">
        <UtilityWordmark />
        <span className="font-mono text-[10px] tracking-widest uppercase">
          Personal invite / 01
        </span>
      </div>
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center py-10">
        <p className="font-mono text-xs tracking-[0.16em] text-stone-500 uppercase">
          Vic → {state.inviteName || 'you'}
        </p>
        <h1 className="mt-5 text-[clamp(2.8rem,8vw,5.8rem)] leading-[0.94] font-black tracking-[-0.065em]">
          THE BASEMENT
          <br />
          LEAGUE
        </h1>
        <div className="mt-12 grid gap-3 border-t border-stone-300 pt-5 sm:grid-cols-[130px_1fr] sm:items-end">
          <label
            htmlFor="utility-invite-name"
            className="font-mono text-xs tracking-wider text-stone-500 uppercase"
          >
            Join as / name
          </label>
          <input
            id="utility-invite-name"
            autoFocus
            value={state.inviteName}
            onChange={(event) => actions.setInviteName(event.target.value)}
            className="w-full border-b-2 border-stone-950 bg-transparent py-2 text-3xl font-bold tracking-tight outline-none focus:border-orange-600"
          />
        </div>
        <p className="mt-5 max-w-lg text-sm leading-relaxed text-stone-600">
          Your name is already filled in. Entering binds this browser to your Player — no password,
          no typed code, no duplicate Players.
        </p>
      </div>
      <div className="sticky bottom-2 mt-auto border-t border-stone-950 bg-stone-100 pt-4">
        <button
          type="button"
          onClick={actions.enterFromInvite}
          disabled={!state.inviteName.trim()}
          className="group flex w-full items-center justify-between bg-stone-950 px-5 py-4 text-left font-bold text-white disabled:opacity-40"
        >
          ENTER LEAGUE <ArrowRight className="size-5 transition group-hover:translate-x-1" />
        </button>
        <p className="mt-2 text-center font-mono text-[10px] tracking-wider text-stone-500 uppercase">
          Invite consumed on entry · Owner can re-issue
        </p>
      </div>
    </main>
  )
}

function UtilityLinkState({ unknown, actions }: VariantProps & { unknown: boolean }) {
  return (
    <main className="min-h-[calc(100vh-9rem)] bg-stone-100 px-5 py-5 text-stone-950 sm:px-8">
      <div className="flex items-center justify-between border-b border-stone-950 pb-4">
        <UtilityWordmark />
        <span className="font-mono text-[10px] tracking-widest uppercase">
          Invite Link / status
        </span>
      </div>
      <div className="mx-auto max-w-3xl py-16 sm:py-24">
        <p
          className={cn(
            'inline-flex items-center gap-2 px-2 py-1 font-mono text-xs font-bold uppercase',
            unknown ? 'bg-red-200 text-red-900' : 'bg-amber-200 text-amber-900',
          )}
        >
          <span className="size-2 rounded-full bg-current" />
          {unknown ? '404 / not found' : 'Used / consumed'}
        </p>
        <h1 className="mt-6 text-5xl font-black tracking-[-0.055em] sm:text-7xl">
          {unknown ? 'INVITE NOT FOUND' : 'ALREADY USED'}
        </h1>
        <div className="mt-10 border-y border-stone-950 py-5 text-base leading-relaxed">
          <p>
            {unknown
              ? "This token does not match a current Invite Link. Check the URL, then ask your League's Owner to send your link again."
              : "This Invite Link was consumed on its first open. On another browser, ask the League's Owner to re-issue it. Your Player, Picks and Record are not replaced."}
          </p>
        </div>
        <dl className="mt-6 grid grid-cols-[100px_1fr] gap-y-3 font-mono text-xs">
          <dt className="text-stone-500">NEXT</dt>
          <dd>Ask Vic, the Owner, for {unknown ? 'your current' : 'a re-issued'} Invite Link.</dd>
          <dt className="text-stone-500">DO NOT</dt>
          <dd>Create a new Player or type a code. Neither path exists.</dd>
        </dl>
        {!unknown && (
          <div className="mt-10 border border-dashed border-stone-400 p-4">
            <p className="font-mono text-xs text-stone-500">
              SAME BROWSER = STRAIGHT IN, NO STATUS PAGE
            </p>
            <button
              type="button"
              onClick={actions.enterUsedOwn}
              className="mt-3 flex items-center gap-2 text-sm font-bold underline underline-offset-4"
            >
              Preview automatic entry <ArrowUpRight className="size-4" />
            </button>
          </div>
        )}
      </div>
    </main>
  )
}

function UtilityLanding({ actions }: VariantProps) {
  return (
    <main className="min-h-[calc(100vh-9rem)] bg-stone-100 px-5 py-5 text-stone-950 sm:px-8">
      <div className="border-b border-stone-950 pb-4">
        <UtilityWordmark />
      </div>
      <div className="py-12 sm:py-16">
        <p className="font-mono text-xs tracking-[0.18em] text-stone-500 uppercase">
          Pick winners / back your friends / no accounts
        </p>
        <h1 className="mt-4 text-[clamp(4rem,15vw,11rem)] leading-[0.78] font-black tracking-[-0.085em]">
          NFL
          <br />
          <span className="text-orange-600">VIBES</span>
        </h1>
      </div>
      <div className="border-t-2 border-stone-950">
        <button
          type="button"
          onClick={() => actions.go('create')}
          className="group grid w-full grid-cols-[48px_1fr_auto] items-center gap-3 border-b border-stone-950 py-6 text-left"
        >
          <span className="font-mono text-sm">01</span>
          <span>
            <strong className="block text-2xl tracking-tight">CREATE A LEAGUE</strong>
            <span className="mt-1 block text-sm text-stone-600">Become the Owner + Player #1</span>
          </span>
          <ArrowUpRight className="size-7 transition group-hover:translate-x-1 group-hover:-translate-y-1" />
        </button>
        <div className="grid grid-cols-[48px_1fr] gap-3 border-b border-stone-300 py-6">
          <span className="font-mono text-sm">02</span>
          <div>
            <strong className="block text-2xl tracking-tight">ENTER WITH AN INVITE LINK</strong>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-stone-600">
              Ask your League's Owner for your personal link, then open it in this browser. No code
              entry field exists here.
            </p>
          </div>
        </div>
      </div>
    </main>
  )
}

function UtilityCreate({ state, actions }: VariantProps) {
  return (
    <main className="min-h-[calc(100vh-9rem)] bg-stone-100 px-5 py-5 text-stone-950 sm:px-8">
      <div className="flex items-center justify-between border-b border-stone-950 pb-4">
        <UtilityWordmark />
        <span className="font-mono text-[10px] tracking-widest uppercase">New League / setup</span>
      </div>
      <div className="mx-auto max-w-4xl py-10 sm:py-14">
        <p className="font-mono text-xs tracking-widest text-orange-600 uppercase">
          Two fields / zero friction
        </p>
        <h1 className="mt-3 text-5xl font-black tracking-[-0.06em] sm:text-7xl">CREATE A LEAGUE</h1>
        <form
          className="mt-10 border-t-2 border-stone-950"
          onSubmit={(event) => {
            event.preventDefault()
            actions.createLeague()
          }}
        >
          <UtilityFormRow number="01" label="Your display name" htmlFor="utility-owner">
            <input
              id="utility-owner"
              value={state.newOwnerName}
              onChange={(event) => actions.setNewOwnerName(event.target.value)}
              placeholder="Vic"
              className="w-full bg-transparent py-5 text-xl font-bold outline-none placeholder:text-stone-400"
            />
          </UtilityFormRow>
          <UtilityFormRow number="02" label="League name" htmlFor="utility-league">
            <input
              id="utility-league"
              value={state.newLeagueName}
              onChange={(event) => actions.setNewLeagueName(event.target.value)}
              placeholder="The Basement League"
              className="w-full bg-transparent py-5 text-xl font-bold outline-none placeholder:text-stone-400"
            />
          </UtilityFormRow>
          <div className="grid gap-2 border-b border-stone-300 py-5 font-mono text-xs sm:grid-cols-3">
            <span className="text-stone-500">RESULT</span>
            <span>ROLE = OWNER</span>
            <span>PLAYER = #1</span>
          </div>
          <div className="flex flex-col gap-4 py-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-md text-xs leading-relaxed text-stone-500">
              Season, current Week and Lock are derived from the NFL catalog. Friends enter later
              through personal Invite Links.
            </p>
            <button
              type="submit"
              disabled={!state.newOwnerName.trim() || !state.newLeagueName.trim()}
              className="flex items-center justify-between gap-8 bg-stone-950 px-5 py-4 text-sm font-bold text-white disabled:opacity-40"
            >
              CREATE + ENTER <ArrowRight className="size-4" />
            </button>
          </div>
        </form>
      </div>
    </main>
  )
}

function UtilityFormRow({
  number,
  label,
  htmlFor,
  children,
}: {
  number: string
  label: string
  htmlFor: string
  children: ReactNode
}) {
  return (
    <div className="grid border-b border-stone-300 sm:grid-cols-[50px_180px_1fr] sm:items-center">
      <span className="pt-5 font-mono text-xs text-stone-500 sm:py-5">{number}</span>
      <label htmlFor={htmlFor} className="pt-2 text-sm font-semibold sm:py-5">
        {label}
      </label>
      {children}
    </div>
  )
}

function UtilityHeader({
  state,
  actions,
  settings = false,
}: VariantProps & { settings?: boolean }) {
  return (
    <header className="bg-stone-950 text-white">
      <div className="flex min-h-14 flex-wrap items-center gap-x-5 gap-y-2 px-4 py-2 sm:px-6">
        <UtilityWordmark />
        <nav className="flex gap-4 font-mono text-[11px] text-stone-400 uppercase">
          <button
            type="button"
            onClick={() => actions.go('league')}
            className={cn(!settings && 'text-white underline underline-offset-4')}
          >
            Picks
          </button>
          <span>Board</span>
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <details className="relative">
            <summary className="flex max-w-48 cursor-pointer list-none items-center gap-2 border border-stone-700 px-3 py-2 font-mono text-[11px]">
              <span className="truncate">{state.currentLeagueName}</span>
              <ChevronDown className="size-3 shrink-0" />
            </summary>
            <div className="absolute top-full right-0 z-40 mt-1 w-64 border border-stone-600 bg-stone-950 p-1 shadow-xl">
              {state.leagues.map((league) => (
                <button
                  key={league.id}
                  type="button"
                  onClick={() => actions.selectLeague(league.id)}
                  className="block w-full px-3 py-2 text-left text-xs hover:bg-stone-800"
                >
                  {league.name}
                  <span className="mt-0.5 block text-stone-500">{league.role}</span>
                </button>
              ))}
            </div>
          </details>
          {state.viewerIsOwner && (
            <button
              type="button"
              aria-label="League settings"
              onClick={() => actions.go('settings')}
              className={cn(
                'p-2 text-stone-400 hover:text-white',
                settings && 'bg-stone-800 text-orange-400',
              )}
            >
              <Settings className="size-4" />
            </button>
          )}
          <span className="font-mono text-xs text-orange-400">
            {state.viewerName.toUpperCase()}
          </span>
        </div>
      </div>
    </header>
  )
}

function UtilitySettings(props: VariantProps) {
  const { state, actions } = props
  const [removeId, setRemoveId] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const [rename, setRename] = useState(state.currentLeagueName)
  const [deleteName, setDeleteName] = useState('')
  const [showDanger, setShowDanger] = useState(false)
  return (
    <div className="min-h-[calc(100vh-9rem)] bg-stone-100 text-stone-950">
      <UtilityHeader {...props} settings />
      <main className="px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-stone-950 pb-4">
          <div>
            <p className="font-mono text-[10px] tracking-widest text-stone-500 uppercase">
              Owner console / League settings
            </p>
            <h1 className="mt-1 text-3xl font-black tracking-[-0.045em]">
              {state.currentLeagueName}
            </h1>
          </div>
          <span className="font-mono text-xs">
            ROSTER {String(state.members.length).padStart(2, '0')} / OWNER VIC
          </span>
        </div>
        <section className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-mono text-xs font-bold tracking-widest uppercase">
              01 / Players + Invite Links
            </h2>
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                actions.addPlayer(newName)
                setNewName('')
              }}
            >
              <input
                aria-label="New Player display name"
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
                placeholder="Add Player by name"
                className="w-44 border border-stone-400 bg-white px-3 py-2 text-xs outline-none focus:border-stone-950"
              />
              <button
                type="submit"
                disabled={!newName.trim()}
                className="flex items-center gap-1 bg-stone-950 px-3 py-2 font-mono text-xs font-bold text-white disabled:opacity-40"
              >
                <Plus className="size-3" />
                ADD
              </button>
            </form>
          </div>
          <div className="mt-3 overflow-x-auto border-y border-stone-950">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-stone-950 font-mono text-[10px] tracking-wider text-stone-500 uppercase">
                  <th className="py-2 pr-4 font-medium">Player</th>
                  <th className="py-2 pr-4 font-medium">Role</th>
                  <th className="py-2 pr-4 font-medium">Invite state</th>
                  <th className="py-2 pr-4 font-medium">Link operations</th>
                  <th className="py-2 text-right font-medium">Remove</th>
                </tr>
              </thead>
              <tbody>
                {state.members.map((member) => (
                  <UtilityMemberRow
                    key={member.id}
                    member={member}
                    confirming={removeId === member.id}
                    onConfirm={() => setRemoveId(removeId === member.id ? null : member.id)}
                    onCancel={() => setRemoveId(null)}
                    onRemove={() => {
                      actions.removeMember(member.id)
                      setRemoveId(null)
                    }}
                    onCopy={() => actions.copyInvite(member)}
                    onReissue={() => actions.reissueInvite(member)}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 max-w-3xl text-xs leading-relaxed text-stone-600">
            <strong>Awaiting</strong> = placeholder User + Player carrying a token.{' '}
            <strong>Entered</strong> = Invite Link opened. Re-issue binds a fresh browser to the
            same User; Picks and Record stay intact.
          </p>
        </section>
        <section className="mt-10 grid gap-8 border-t border-stone-300 pt-5 lg:grid-cols-2">
          <div>
            <h2 className="font-mono text-xs font-bold tracking-widest uppercase">02 / Rename</h2>
            <form
              className="mt-3 flex"
              onSubmit={(event) => {
                event.preventDefault()
                actions.renameLeague(rename)
              }}
            >
              <input
                aria-label="League name"
                value={rename}
                onChange={(event) => setRename(event.target.value)}
                className="min-w-0 flex-1 border border-stone-400 bg-white px-3 py-2.5 text-sm"
              />
              <button
                type="submit"
                disabled={!rename.trim() || rename.trim() === state.currentLeagueName}
                className="bg-stone-950 px-4 font-mono text-xs font-bold text-white disabled:opacity-40"
              >
                SAVE NAME
              </button>
            </form>
            <p className="mt-2 text-xs text-stone-500">
              Free-form · no uniqueness rule · one live name everywhere.
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={() => setShowDanger(!showDanger)}
              className="flex w-full items-center justify-between font-mono text-xs font-bold tracking-widest text-red-800 uppercase"
            >
              <span>03 / Delete League</span>
              <span>{showDanger ? '−' : '+'}</span>
            </button>
            {showDanger && (
              <div className="mt-3 border border-red-800 bg-red-50 p-4">
                <p className="text-xs leading-relaxed text-red-950">
                  Hard-delete this League, every Player, and all of their Picks and Records. NFL
                  Games and Game Results remain global and untouched.
                </p>
                <form
                  className="mt-4"
                  onSubmit={(event) => {
                    event.preventDefault()
                    actions.deleteLeague()
                  }}
                >
                  <label
                    htmlFor="utility-delete"
                    className="font-mono text-[10px] font-bold text-red-900 uppercase"
                  >
                    Type “{state.currentLeagueName}”
                  </label>
                  <input
                    id="utility-delete"
                    value={deleteName}
                    onChange={(event) => setDeleteName(event.target.value)}
                    className="mt-2 w-full border border-red-400 bg-white px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={deleteName !== state.currentLeagueName}
                    className="mt-3 flex items-center gap-2 bg-red-800 px-4 py-2.5 font-mono text-xs font-bold text-white disabled:opacity-40"
                  >
                    <Trash2 className="size-3.5" />
                    DELETE FOREVER
                  </button>
                </form>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  )
}

function UtilityMemberRow({
  member,
  confirming,
  onConfirm,
  onCancel,
  onRemove,
  onCopy,
  onReissue,
}: {
  member: Member
  confirming: boolean
  onConfirm: () => void
  onCancel: () => void
  onRemove: () => void
  onCopy: () => void
  onReissue: () => void
}) {
  return (
    <>
      <tr className="border-b border-stone-300">
        <td className="py-3 pr-4 font-bold">{member.name}</td>
        <td className="py-3 pr-4 font-mono text-xs">{member.role.toUpperCase()}</td>
        <td className="py-3 pr-4">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 font-mono text-[11px] font-bold',
              member.status === 'awaiting' && member.role !== 'Owner'
                ? 'text-amber-800'
                : 'text-emerald-800',
            )}
          >
            <span className="size-1.5 rounded-full bg-current" />
            {member.role === 'Owner'
              ? 'LIVE IDENTITY'
              : member.status === 'entered'
                ? 'ENTERED'
                : 'AWAITING'}
          </span>
        </td>
        <td className="py-3 pr-4">
          {member.role === 'Owner' ? (
            <span className="font-mono text-[11px] text-stone-500">THIS BROWSER</span>
          ) : (
            <div className="flex gap-3">
              {member.status === 'awaiting' && (
                <button
                  type="button"
                  onClick={onCopy}
                  className="flex items-center gap-1 font-mono text-[11px] font-bold underline underline-offset-4"
                >
                  <Copy className="size-3" />
                  COPY LINK
                </button>
              )}
              <button
                type="button"
                onClick={onReissue}
                className="flex items-center gap-1 font-mono text-[11px] text-stone-600 underline underline-offset-4"
              >
                <RefreshCw className="size-3" />
                RE-ISSUE
              </button>
            </div>
          )}
        </td>
        <td className="py-3 text-right">
          {member.role !== 'Owner' && (
            <button
              type="button"
              onClick={onConfirm}
              className="p-1 text-stone-500 hover:text-red-800"
              aria-label={`Remove ${member.name}`}
            >
              <Trash2 className="size-4" />
            </button>
          )}
        </td>
      </tr>
      {confirming && (
        <tr className="border-b border-red-800 bg-red-50">
          <td colSpan={5} className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="max-w-2xl text-xs leading-relaxed text-red-950">
                <strong>REMOVE {member.name.toUpperCase()}?</strong> This permanently hard-deletes
                the Player. <strong>Their Picks and Record go too.</strong> No undo.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onCancel}
                  className="border border-red-800 px-3 py-2 font-mono text-[11px]"
                >
                  CANCEL
                </button>
                <button
                  type="button"
                  onClick={onRemove}
                  className="bg-red-800 px-3 py-2 font-mono text-[11px] font-bold text-white"
                >
                  REMOVE + DELETE HISTORY
                </button>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

function UtilityPicker({ state, actions }: VariantProps) {
  return (
    <main className="min-h-[calc(100vh-9rem)] bg-stone-100 px-5 py-5 text-stone-950 sm:px-8">
      <div className="flex items-center justify-between border-b border-stone-950 pb-4">
        <UtilityWordmark />
        <span className="font-mono text-xs">USER / VIC</span>
      </div>
      <div className="py-10">
        <p className="font-mono text-xs tracking-widest text-stone-500 uppercase">
          This browser belongs to {state.leagues.length} Leagues
        </p>
        <h1 className="mt-2 text-5xl font-black tracking-[-0.06em] sm:text-7xl">LEAGUE INDEX</h1>
      </div>
      <div className="border-t-2 border-stone-950">
        {state.leagues.map((league, index) => (
          <button
            key={league.id}
            type="button"
            onClick={() => actions.selectLeague(league.id)}
            className="group grid w-full gap-3 border-b border-stone-950 py-5 text-left transition hover:bg-stone-200 sm:grid-cols-[50px_1fr_140px_120px_30px] sm:items-center"
          >
            <span className="font-mono text-xs text-stone-500">
              L/{String(index + 1).padStart(2, '0')}
            </span>
            <span>
              <strong className="block text-2xl tracking-tight">{league.name}</strong>
              <span className="mt-1 block text-xs text-stone-600">{league.detail}</span>
            </span>
            <span className="font-mono text-xs">{league.role.toUpperCase()}</span>
            <span className="font-mono text-xs">{league.playerCount} PLAYERS</span>
            <ArrowUpRight className="size-5 transition group-hover:translate-x-1 group-hover:-translate-y-1" />
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => actions.go('create')}
        className="mt-5 flex items-center gap-2 font-mono text-xs font-bold underline underline-offset-4"
      >
        <Plus className="size-4" />
        CREATE ANOTHER LEAGUE
      </button>
      <p className="mt-10 font-mono text-[10px] tracking-wider text-stone-500 uppercase">
        0 = landing · 1 = straight in · 2+ = this index + header switcher
      </p>
    </main>
  )
}

function UtilityLeague(props: VariantProps) {
  const { state, actions } = props
  return (
    <div className="min-h-[calc(100vh-9rem)] bg-stone-100 text-stone-950">
      <UtilityHeader {...props} />
      <main className="px-4 py-6 sm:px-6">
        <div className="border-b-2 border-stone-950 pb-5">
          <p className="font-mono text-[10px] tracking-widest text-stone-500 uppercase">
            2026 / Week 12 / {state.viewerName}
          </p>
          <h1 className="mt-2 text-4xl font-black tracking-[-0.05em] sm:text-6xl">
            {state.currentLeagueName}
          </h1>
        </div>
        <div className="grid border-b border-stone-950 sm:grid-cols-3">
          {[
            { label: 'PICKS MADE', value: '12/16' },
            { label: 'LOCK', value: 'THU 1PM ET' },
            { label: 'YOUR ROLE', value: state.viewerIsOwner ? 'OWNER' : 'PLAYER' },
          ].map((item) => (
            <div
              key={item.label}
              className="border-b border-stone-300 py-5 sm:border-r sm:border-b-0 sm:pr-5"
            >
              <p className="font-mono text-[10px] text-stone-500">{item.label}</p>
              <p className="mt-2 text-2xl font-black tracking-tight">{item.value}</p>
            </div>
          ))}
        </div>
        <section className="mt-8 max-w-3xl">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-xs font-bold tracking-widest uppercase">
              Week 12 / Pick sheet
            </h2>
            <span className="font-mono text-xs text-orange-700">4 BLANK</span>
          </div>
          <div className="mt-3 border-y border-stone-950">
            {['CHI @ DET', 'LV @ DAL', 'PIT @ BUF', 'ATL @ CAR'].map((game, index) => (
              <div
                key={game}
                className="grid grid-cols-[35px_1fr_auto] border-b border-stone-300 py-3 font-mono text-xs last:border-0"
              >
                <span className="text-stone-500">{String(index + 1).padStart(2, '0')}</span>
                <strong>{game}</strong>
                <span className={index === 3 ? 'text-orange-700' : 'text-emerald-800'}>
                  {index === 3 ? '— BLANK' : '✓ PICKED'}
                </span>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="mt-5 flex w-full items-center justify-between bg-stone-950 px-5 py-4 text-sm font-bold text-white sm:w-auto sm:gap-12"
          >
            OPEN PICK SHEET <ArrowRight className="size-4" />
          </button>
          {state.viewerIsOwner && (
            <button
              type="button"
              onClick={() => actions.go('settings')}
              className="mt-5 flex items-center gap-2 font-mono text-xs font-bold underline underline-offset-4"
            >
              <Settings className="size-3.5" />
              MANAGE PLAYERS + INVITE LINKS
            </button>
          )}
        </section>
      </main>
    </div>
  )
}
