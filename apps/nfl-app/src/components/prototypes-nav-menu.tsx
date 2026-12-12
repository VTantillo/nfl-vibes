import { Link, linkOptions, useRouterState } from '@tanstack/react-router'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@ui-sdk/react/menu'
import { CheckIcon, ChevronDownIcon } from 'lucide-react'

import { cn } from '@/lib/utils'

const PROTOTYPE_LINKS = [
  {
    label: 'Weekly Screens',
    link: linkOptions({
      to: '/prototype/weekly-screens',
      search: { variant: 'A' },
    }),
  },
  {
    label: 'Phone Screens',
    link: linkOptions({
      to: '/prototype/phone-screens',
      search: { variant: 'A' },
    }),
  },
  {
    label: 'Membership & Invites',
    link: linkOptions({
      to: '/prototype/membership-screens',
      search: { variant: 'D', screen: 'invite' },
    }),
  },
  {
    label: 'Bracket Compare',
    link: linkOptions({
      to: '/prototype/bracket-compare',
      search: { variant: 'A', scene: 'fieldset', viewer: 'vic' },
    }),
  },
  {
    label: 'Pick History',
    link: linkOptions({
      to: '/prototype/pick-history',
      search: { variant: 'A', viewer: 'vic' },
    }),
  },
  {
    label: 'Admin Editor',
    link: linkOptions({
      to: '/prototype/admin-editor',
      search: { variant: 'A' },
    }),
  },
] as const

export function PrototypesNavMenu() {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const isPrototypeActive = pathname.startsWith('/prototype/')

  return (
    <Menu>
      <MenuTrigger
        className={cn(
          'inline-flex items-center gap-1 border-0 bg-transparent px-2 py-1 text-base font-normal text-foreground shadow-none hover:bg-accent hover:text-accent-foreground',
          isPrototypeActive && 'font-bold',
        )}
      >
        Prototypes
        <ChevronDownIcon className="size-4" aria-hidden="true" />
      </MenuTrigger>
      <MenuContent align="start" sideOffset={6} className="min-w-52">
        {PROTOTYPE_LINKS.map((item) => {
          const isCurrent = pathname === item.link.to
          return (
            <MenuItem
              key={item.link.to}
              value={item.link.to}
              render={
                <Link
                  {...item.link}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 no-underline',
                    isCurrent && 'font-semibold',
                  )}
                />
              }
            >
              <span>{item.label}</span>
              {isCurrent && <CheckIcon className="size-3.5 shrink-0" aria-hidden="true" />}
            </MenuItem>
          )
        })}
      </MenuContent>
    </Menu>
  )
}
