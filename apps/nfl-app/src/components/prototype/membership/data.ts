// PROTOTYPE (throwaway) — shared in-memory state types for the membership UI.
// Three variants of the invite and membership screens, switchable via
// ?variant= on /prototype/membership-screens. No backend or persistence.

export type VariantKey = 'A' | 'B' | 'C' | 'D'

export type Screen =
  | 'invite'
  | 'used'
  | 'unknown'
  | 'landing'
  | 'create'
  | 'settings'
  | 'single'
  | 'picker'
  | 'league'

export const SCREENS: { key: Screen; label: string }[] = [
  { key: 'invite', label: 'Fresh Invite Link' },
  { key: 'used', label: 'Used Invite Link' },
  { key: 'unknown', label: 'Unknown Invite Link' },
  { key: 'landing', label: '0 Leagues · Landing' },
  { key: 'create', label: 'Create a League' },
  { key: 'settings', label: 'Owner · League settings' },
  { key: 'single', label: '1 League · Straight in' },
  { key: 'picker', label: '2+ Leagues · Picker' },
  { key: 'league', label: 'Inside a League' },
]

export type Member = {
  id: string
  name: string
  role: 'Owner' | 'Player'
  status: 'awaiting' | 'entered'
  inviteVersion: number
}

export type LeagueSummary = {
  id: string
  name: string
  role: 'Owner' | 'Player'
  playerCount: number
  detail: string
}

export type MembershipState = {
  members: Member[]
  leagues: LeagueSummary[]
  currentLeagueId: string
  currentLeagueName: string
  viewerName: string
  viewerIsOwner: boolean
  inviteName: string
  newOwnerName: string
  newLeagueName: string
  rosterPreview: 'launch' | 'mixed'
  toast: string | null
}

export type MembershipActions = {
  go: (screen: Screen) => void
  setInviteName: (name: string) => void
  setNewOwnerName: (name: string) => void
  setNewLeagueName: (name: string) => void
  enterFromInvite: () => void
  enterUsedOwn: () => void
  enterAsOwner: () => void
  createLeague: () => void
  selectLeague: (id: string) => void
  copyInvite: (member: Member) => void
  reissueInvite: (member: Member) => void
  removeMember: (id: string) => void
  addPlayer: (name: string) => void
  renameLeague: (name: string) => void
  deleteLeague: () => void
  setRosterPreview: (preview: 'launch' | 'mixed') => void
  dismissToast: () => void
}

export type VariantProps = {
  screen: Screen
  state: MembershipState
  actions: MembershipActions
}

export const INITIAL_MEMBERS: Member[] = [
  { id: 'vic', name: 'Vic', role: 'Owner', status: 'entered', inviteVersion: 1 },
  { id: 'jesse', name: 'Jesse', role: 'Player', status: 'awaiting', inviteVersion: 1 },
  { id: 'hector', name: 'Hector', role: 'Player', status: 'awaiting', inviteVersion: 1 },
  { id: 'kane', name: 'Kane', role: 'Player', status: 'awaiting', inviteVersion: 1 },
  { id: 'ale', name: 'Ale', role: 'Player', status: 'awaiting', inviteVersion: 1 },
]

export const INITIAL_LEAGUES: LeagueSummary[] = [
  {
    id: 'basement',
    name: 'The Basement League',
    role: 'Owner',
    playerCount: 5,
    detail: 'Week 12 · Picks lock Thursday',
  },
  {
    id: 'sunday',
    name: 'Sunday Sadness',
    role: 'Player',
    playerCount: 8,
    detail: 'Week 12 · 14 of 16 Picks made',
  },
]

export function invitePath(member: Member) {
  return `/join/prototype-${member.id}-v${member.inviteVersion}`
}
