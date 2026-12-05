import { useMemo } from 'react'
import { useStore, OWN_TECH } from '../store/store'
import type { Ticket } from '../data/types'

/** Demo data-scoping: some roles see only their own service center / branch. */
export function useScope() {
  const role = useStore((s) => s.role)
  const scs = useStore((s) => s.serviceCenters)
  return useMemo(() => {
    const ownSc = scs[0] // "Skill Services", Pune
    if (role === 'Technician' && OWN_TECH) return { scId: ownSc.id, techId: OWN_TECH.id, label: `Your jobs · ${ownSc.name}` }
    if (role === 'Service Center' || role === 'Technician') return { scId: ownSc.id, label: `${ownSc.name} (${ownSc.code})` }
    if (role === 'Branch') return { branch: 'PUN', label: 'Pune branch' }
    if (role === 'Dealer') return { branch: 'PUN', dealer: true, label: 'Dealer DL-PUN-014' }
    return { label: 'All branches' }
  }, [role, scs])
}

export function useScopedTickets(): Ticket[] {
  const tickets = useStore((s) => s.tickets)
  const scope = useScope()
  return useMemo(
    () => tickets.filter((t) => (!scope.scId || t.scId === scope.scId) && (!('techId' in scope) || !scope.techId || t.technicianId === scope.techId) && (!scope.branch || t.branchCode === scope.branch) && (!scope.dealer || t.source === 'Dealer Portal')),
    [tickets, scope],
  )
}
