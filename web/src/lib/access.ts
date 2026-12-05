import type { RoleName } from '../data/types'

export const ALL_ROLES: RoleName[] = ['Admin', 'Call Center', 'Service Center', 'Technician', 'Branch', 'Manager', 'Warehouse', 'Claims', 'Auditor', 'Dealer']

/** Which roles may open each CRM area. Order matters: the first prefix match wins. */
const ROUTES: [string, RoleName[] | 'all'][] = [
  ['/app/tickets/new', ['Admin', 'Call Center', 'Dealer']],
  ['/app/tickets', 'all'],
  ['/app/appointments', ['Admin', 'Call Center', 'Service Center', 'Technician', 'Branch']],
  ['/app/customers', ['Admin', 'Call Center', 'Service Center', 'Technician', 'Dealer', 'Manager', 'Branch']],
  ['/app/channels', ['Admin', 'Call Center']],
  ['/app/spares', ['Admin', 'Service Center', 'Technician', 'Branch', 'Manager', 'Warehouse']],
  ['/app/inventory', ['Admin', 'Service Center', 'Warehouse', 'Manager', 'Branch']],
  ['/app/amc', ['Admin', 'Service Center', 'Call Center', 'Manager', 'Branch']],
  ['/app/warranty', ['Admin', 'Call Center', 'Manager', 'Service Center', 'Branch']],
  ['/app/claims', ['Admin', 'Claims', 'Auditor', 'Manager', 'Service Center', 'Branch']],
  ['/app/escalations', ['Admin', 'Manager', 'Branch', 'Call Center']],
  ['/app/reports', ['Admin', 'Manager', 'Branch', 'Claims', 'Auditor']],
  ['/app/service-centers', ['Admin', 'Branch', 'Manager', 'Claims', 'Auditor']],
  ['/app/masters', ['Admin']],
  ['/app/imports', ['Admin', 'Warehouse']],
  ['/app/users', ['Admin']],
  ['/app/training', 'all'],
  ['/app', ['Admin', 'Call Center', 'Service Center', 'Branch', 'Manager']],
]

export function rolesFor(path: string): RoleName[] | 'all' {
  const hit = ROUTES.find(([p]) => (p === '/app' ? path === '/app' || path === '/app/' : path === p || path.startsWith(p + '/') || path.startsWith(p + '?')))
  return hit ? hit[1] : ['Admin']
}
export const canSee = (role: RoleName, path: string) => { const r = rolesFor(path); return r === 'all' || r.includes(role) }

/** Where each role lands after signing in or when it opens a page it can't use. */
export const HOME: Record<RoleName, string> = {
  Admin: '/app', 'Call Center': '/app', 'Service Center': '/app', Branch: '/app', Manager: '/app',
  Technician: '/app/tickets', Warehouse: '/app/spares', Claims: '/app/claims', Auditor: '/app/claims', Dealer: '/app/tickets',
}

/** Actions on a ticket and elsewhere. Anything not listed is read-only for that role. */
const ACTIONS = {
  moveStatus: ['Admin', 'Call Center', 'Service Center', 'Technician', 'Branch'],
  schedule: ['Admin', 'Call Center', 'Service Center', 'Technician', 'Branch'],
  requestParts: ['Admin', 'Service Center', 'Technician'],
  assignTechnician: ['Admin', 'Service Center', 'Branch'],
  reassignCenter: ['Admin', 'Branch', 'Manager', 'Call Center'],
  addNote: ['Admin', 'Call Center', 'Service Center', 'Technician', 'Branch', 'Manager', 'Auditor', 'Claims', 'Dealer'],
  remind: ['Admin', 'Call Center', 'Branch', 'Manager'],
  sellContract: ['Admin', 'Call Center', 'Service Center'],
  register: ['Admin', 'Call Center', 'Dealer'],
} satisfies Record<string, RoleName[]>
export type Action = keyof typeof ACTIONS
export const can = (role: RoleName, a: Action) => (ACTIONS[a] as RoleName[]).includes(role)

export const ROLE_INFO: Record<RoleName, { blurb: string; email: string }> = {
  Admin: { blurb: 'Every module, masters, users and settings', email: 'admin@throughline.example' },
  'Call Center': { blurb: 'Register from every channel and follow each ticket to closure', email: 'neha@cc.throughline.example' },
  'Service Center': { blurb: 'Confirm visits, assign technicians, spend stock, raise POs', email: 'skill.services@asc.throughline.example' },
  Technician: { blurb: 'Today’s jobs, serial scan, parts and the customer’s code', email: 'tech@asc.throughline.example' },
  Branch: { blurb: 'Pune branch: L1 approvals, routing gaps, escalations', email: 'pun.branch@throughline.example' },
  Manager: { blurb: 'L2 approvals, escalations and the reports that matter', email: 'ritu@throughline.example' },
  Warehouse: { blurb: 'Dispatch approved spare POs and exchange SAP files', email: 'wh.bhiwandi@throughline.example' },
  Claims: { blurb: 'Bill audited claims and record payouts', email: 'claims@throughline.example' },
  Auditor: { blurb: 'Audit service-center claims against proof', email: 'meena.audit@throughline.example' },
  Dealer: { blurb: 'Raise installation requests for your customers', email: 'baner@dealer.example' },
}
