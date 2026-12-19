// People come from Settings, People (editable). Never hard-code names in components.
// Until the settings API exists these are the defaults from the design system.
export type PersonId = 'me' | 'wife' | 'shared'

export interface Person { id: PersonId; name: string; glyph: string | null }

export const DEFAULT_PEOPLE: Person[] = [
  { id: 'me', name: 'Doda', glyph: '🐣' },
  { id: 'wife', name: 'Koki', glyph: '🦋' },
  { id: 'shared', name: 'Shared', glyph: null },
]

export function usePeople() {
  return DEFAULT_PEOPLE
}
