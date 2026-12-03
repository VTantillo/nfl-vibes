import { createFileRoute, useNavigate } from '@tanstack/react-router'
// PROTOTYPE (throwaway) — /prototype/membership-screens
// Three variants (Guided / Workflow / Utility) of the invite and membership
// screens, switchable via ?variant=, for "Prototype the invite and membership
// screens". Every screen is shareable through ?screen=. In-memory only.
import { useState } from 'react'

import {
  INITIAL_LEAGUES,
  INITIAL_MEMBERS,
  SCREENS,
  invitePath,
  type LeagueSummary,
  type Member,
  type MembershipActions,
  type MembershipState,
  type Screen,
  type VariantKey,
} from '@/components/prototype/membership/data'
import { MembershipHarness } from '@/components/prototype/membership/harness'
import { PrototypeSwitcher, VARIANTS } from '@/components/prototype/membership/switcher'
import { VariantGuided } from '@/components/prototype/membership/variant-guided'
import { VariantUtility } from '@/components/prototype/membership/variant-utility'

import '@/components/prototype/membership/themes.css'
import { VariantWorkflow } from '@/components/prototype/membership/variant-workflow'

export const Route = createFileRoute('/prototype/membership-screens')({
  validateSearch: (search: Record<string, unknown>): { variant: VariantKey; screen: Screen } => {
    const variant = VARIANTS.some((item) => item.key === search.variant)
      ? (search.variant as VariantKey)
      : 'D'
    const screen = SCREENS.some((item) => item.key === search.screen)
      ? (search.screen as Screen)
      : 'invite'
    return { variant, screen }
  },
  component: MembershipScreensPrototype,
})

function MembershipScreensPrototype() {
  const { variant, screen } = Route.useSearch()
  const navigate = useNavigate()
  const [members, setMembers] = useState<Member[]>(INITIAL_MEMBERS)
  const [leagues, setLeagues] = useState<LeagueSummary[]>(INITIAL_LEAGUES)
  const [currentLeagueId, setCurrentLeagueId] = useState('basement')
  const [viewerName, setViewerName] = useState('Vic')
  const [viewerIsOwner, setViewerIsOwner] = useState(true)
  const [inviteName, setInviteName] = useState('Jesse')
  const [newOwnerName, setNewOwnerName] = useState('Vic')
  const [newLeagueName, setNewLeagueName] = useState('')
  const [rosterPreview, setRosterPreview] = useState<'launch' | 'mixed'>('launch')
  const [toast, setToast] = useState<string | null>(null)

  const currentLeagueName =
    leagues.find((league) => league.id === currentLeagueId)?.name ?? 'The Basement League'

  const navigateTo = (nextVariant: VariantKey, nextScreen: Screen) =>
    navigate({
      to: '/prototype/membership-screens',
      search: { variant: nextVariant, screen: nextScreen },
      replace: true,
    })

  const go = (nextScreen: Screen) => {
    // Jumping through the prototype screen menu uses Vic's Owner browser for
    // Owner-only and multi-League views. Entering through an Invite Link below
    // deliberately lands as Jesse instead, so the Owner gate stays visible.
    if (['settings', 'single', 'picker', 'league'].includes(nextScreen)) {
      setViewerName('Vic')
      setViewerIsOwner(true)
      if (nextScreen === 'settings' || nextScreen === 'single') setCurrentLeagueId('basement')
    }
    if (nextScreen === 'single') {
      notify(
        'Only one League belongs to this browser, so it opens directly — no League picker stop.',
      )
    }
    navigateTo(variant, nextScreen)
  }

  const notify = (message: string) => setToast(message)

  const enterFromInvite = () => {
    if (!inviteName.trim()) return
    setMembers((current) =>
      current.map((member) =>
        member.id === 'jesse' ? { ...member, name: inviteName.trim(), status: 'entered' } : member,
      ),
    )
    setViewerName(inviteName.trim())
    setViewerIsOwner(false)
    setCurrentLeagueId('basement')
    notify(`Entered The Basement League as ${inviteName.trim()}. The Invite Link is now consumed.`)
    navigateTo(variant, 'league')
  }

  const enterUsedOwn = () => {
    setViewerName('Jesse')
    setViewerIsOwner(false)
    setCurrentLeagueId('basement')
    notify(
      "This browser already owns Jesse's Player, so the used Invite Link goes straight into the League.",
    )
    navigateTo(variant, 'league')
  }

  const enterAsOwner = () => {
    setViewerName('Vic')
    setViewerIsOwner(true)
    setCurrentLeagueId('basement')
    navigateTo(variant, 'league')
  }

  const createLeague = () => {
    const name = newLeagueName.trim()
    const owner = newOwnerName.trim()
    if (!name || !owner) return
    const id = `created-${Date.now()}`
    setLeagues((current) => [
      ...current,
      { id, name, role: 'Owner', playerCount: 1, detail: 'New League · Week state derived' },
    ])
    setCurrentLeagueId(id)
    setMembers([{ id: 'owner', name: owner, role: 'Owner', status: 'entered', inviteVersion: 1 }])
    setViewerName(owner)
    setViewerIsOwner(true)
    setNewLeagueName('')
    notify(`Created ${name}. ${owner} is the Owner and Player #1.`)
    navigateTo(variant, 'league')
  }

  const selectLeague = (id: string) => {
    const league = leagues.find((item) => item.id === id)
    if (!league) return
    setCurrentLeagueId(id)
    setViewerName('Vic')
    setViewerIsOwner(league.role === 'Owner')
    if (id === 'basement') setMembers(INITIAL_MEMBERS)
    navigateTo(variant, 'league')
  }

  const copyInvite = (member: Member) => {
    const url = `${window.location.origin}${invitePath(member)}`
    void navigator.clipboard?.writeText(url).catch(() => undefined)
    notify(`Invite Link copied for ${member.name}. Send it only to that person.`)
  }

  const reissueInvite = (member: Member) => {
    setMembers((current) =>
      current.map((item) =>
        item.id === member.id ? { ...item, inviteVersion: item.inviteVersion + 1 } : item,
      ),
    )
    notify(
      member.status === 'entered'
        ? `Re-issued ${member.name}'s Invite Link. Their User, Picks and Record stay intact; the new link rescues a fresh browser.`
        : `Re-issued ${member.name}'s Invite Link. Only the newest link can be used.`,
    )
  }

  const removeMember = (id: string) => {
    const member = members.find((item) => item.id === id)
    if (!member || member.role === 'Owner') return
    setMembers((current) => current.filter((item) => item.id !== id))
    notify(
      `${member.name} was removed. Their Picks and Record were permanently deleted (prototype only).`,
    )
  }

  const addPlayer = (name: string) => {
    const trimmed = name.trim()
    if (!trimmed) return
    const id = `${trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`
    setMembers((current) => [
      ...current,
      { id, name: trimmed, role: 'Player', status: 'awaiting', inviteVersion: 1 },
    ])
    notify(`${trimmed} added. Copy their personal Invite Link and send it to them.`)
  }

  const renameLeague = (name: string) => {
    const trimmed = name.trim()
    if (!trimmed) return
    setLeagues((current) =>
      current.map((league) =>
        league.id === currentLeagueId ? { ...league, name: trimmed } : league,
      ),
    )
    notify(`League renamed to ${trimmed}.`)
  }

  const deleteLeague = () => {
    const deletedName = currentLeagueName
    const remaining = leagues.filter((league) => league.id !== currentLeagueId)
    setLeagues(remaining)
    notify(
      `${deletedName} and its Players, Picks and Records were permanently deleted (prototype only).`,
    )
    if (remaining.length === 0) {
      navigateTo(variant, 'landing')
    } else {
      setCurrentLeagueId(remaining[0].id)
      navigateTo(variant, 'picker')
    }
  }

  const setRoster = (preview: 'launch' | 'mixed') => {
    setRosterPreview(preview)
    setMembers(
      INITIAL_MEMBERS.map((member) =>
        preview === 'mixed' && ['jesse', 'hector'].includes(member.id)
          ? { ...member, status: 'entered' }
          : { ...member },
      ),
    )
  }

  const reset = () => {
    setMembers(INITIAL_MEMBERS)
    setLeagues(INITIAL_LEAGUES)
    setCurrentLeagueId('basement')
    setViewerName('Vic')
    setViewerIsOwner(true)
    setInviteName('Jesse')
    setNewOwnerName('Vic')
    setNewLeagueName('')
    setRosterPreview('launch')
    setToast(null)
  }

  const state: MembershipState = {
    members,
    leagues: screen === 'single' ? leagues.filter((league) => league.id === 'basement') : leagues,
    currentLeagueId,
    currentLeagueName,
    viewerName,
    viewerIsOwner,
    inviteName,
    newOwnerName,
    newLeagueName,
    rosterPreview,
    toast,
  }

  const actions: MembershipActions = {
    go,
    setInviteName,
    setNewOwnerName,
    setNewLeagueName,
    enterFromInvite,
    enterUsedOwn,
    enterAsOwner,
    createLeague,
    selectLeague,
    copyInvite,
    reissueInvite,
    removeMember,
    addPlayer,
    renameLeague,
    deleteLeague,
    setRosterPreview: setRoster,
    dismissToast: () => setToast(null),
  }

  return (
    <div className="bg-background text-foreground min-h-screen pb-28">
      <MembershipHarness
        currentScreen={screen}
        rosterPreview={rosterPreview}
        onScreen={go}
        onRosterPreview={setRoster}
        onReset={reset}
        toast={toast}
        onDismissToast={() => setToast(null)}
      />
      {variant === 'A' && <VariantGuided screen={screen} state={state} actions={actions} />}
      {variant === 'B' && <VariantWorkflow screen={screen} state={state} actions={actions} />}
      {variant === 'C' && (
        <div className="membership-utility">
          <VariantUtility screen={screen} state={state} actions={actions} />
        </div>
      )}
      {variant === 'D' && (
        <div className="membership-synthesis">
          <VariantGuided screen={screen} state={state} actions={actions} />
        </div>
      )}
      <PrototypeSwitcher current={variant} onSelect={(next) => navigateTo(next, screen)} />
    </div>
  )
}
