import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import * as seed from '../data/seed'
import type {
  AmcContract, Asset, Attachment, CallType, Claim, Customer, EwContract, Escalation, ImportJob, InventoryItem, LedgerEntry, Priority,
  RoleName, ServiceCenter, Source, SparePO, Ticket, TicketEvent, TicketStatus, User, AmcPlan,
} from '../data/types'
import { addMonths, productWarranty, uid, type WarrantyContext } from '../lib/utils'

const now = () => new Date().toISOString()

interface Data {
  customers: Customer[]
  assets: Asset[]
  tickets: Ticket[]
  sparePOs: SparePO[]
  inventory: InventoryItem[]
  ledger: LedgerEntry[]
  amcContracts: AmcContract[]
  amcPlans: AmcPlan[]
  ewContracts: EwContract[]
  claims: Claim[]
  escalations: Escalation[]
  users: User[]
  serviceCenters: ServiceCenter[]
  importJobs: ImportJob[]
  callbacks: { mobile: string; source: Source; requestedAt: string }[]
}

interface State extends Data {
  role: RoleName
  userName: string
  toasts: { id: string; text: string; tone: 'success' | 'error' | 'info' }[]
  setRole: (r: RoleName) => void
  signedIn: boolean
  signIn: (r: RoleName) => void
  signOut: () => void
  toast: (text: string, tone?: 'success' | 'error' | 'info') => void
  dismiss: (id: string) => void
  reset: () => void

  createCustomer: (c: Omit<Customer, 'id' | 'createdAt' | 'branchCode'>) => Customer
  requestCallback: (mobile: string, source: Source) => void
  addAsset: (a: Omit<Asset, 'id'>) => Asset
  updateAsset: (id: string, patch: Partial<Asset>) => void
  createTicket: (input: { customerId: string; assetId: string; callType: CallType; source: Source; priority: Priority; symptom: string; description: string; scId: string }) => Ticket | { duplicate: Ticket }
  changeStatus: (ticketId: string, to: TicketStatus, extra?: { remark?: string; estimate?: number; closureCode?: string; standby?: Ticket['standby']; cancelReason?: string; serial?: string }) => string | null
  addNote: (ticketId: string, text: string) => void
  addAttachment: (ticketId: string, name: string, kind: Attachment['kind']) => void
  addReminder: (ticketId: string, at: string, text: string) => void
  proposeAppointment: (ticketId: string, date: string, slot: string) => string
  confirmAppointmentOtp: (ticketId: string) => void
  assignTechnician: (ticketId: string, techId: string) => void
  reassignSC: (ticketId: string, scId: string) => void

  createPO: (ticketId: string, lines: { partId: string; qty: number; warrantyStatus: 'In Warranty' | 'Out of Warranty'; unitPrice: number }[]) => { po?: SparePO; fromStock: string[] }
  approvePO: (poId: string, level: 'L1 Branch' | 'L2 Manager', approve: boolean, remark?: string) => void
  dispatchPO: (poId: string, courier: string, docket: string) => void
  grnPO: (poId: string) => void
  adjustStock: (scId: string, partId: string, delta: number) => void

  sellAmc: (assetId: string, planId: string, scId: string) => AmcContract
  sellEw: (assetId: string, planId: string) => EwContract
  auditClaim: (claimId: string, approve: boolean, remark?: string) => void
  billClaims: (scId: string, month: string) => number
  payClaims: (ids: string[]) => void
  updateEscalation: (id: string, patch: Partial<Escalation>) => void
  generatePms: () => number

  toggleUser: (id: string) => void
  addUser: (u: Omit<User, 'id' | 'lastLogin'>) => void
  addImportJob: (j: Omit<ImportJob, 'id' | 'at' | 'by'>) => void
  toggleSC: (id: string) => void
}

const seedData = (): Data => ({
  customers: seed.customers,
  assets: seed.assets,
  tickets: seed.tickets,
  sparePOs: seed.sparePOs,
  inventory: seed.inventory,
  ledger: seed.ledger,
  amcContracts: seed.amcContracts,
  amcPlans: seed.amcPlans,
  ewContracts: seed.ewContracts,
  claims: seed.claims,
  escalations: seed.escalations,
  users: seed.users,
  serviceCenters: seed.serviceCenters,
  importJobs: seed.importJobs,
  callbacks: [],
})

/** The demo technician: the busiest active technician at the demo service center (scope.ts uses the first center). */
export const OWN_TECH = (() => {
  const sc = seed.serviceCenters[0]
  const techs = seed.technicians.filter((t) => t.scId === sc.id && t.active)
  const load = (id: string) => seed.tickets.filter((t) => t.technicianId === id).length
  return techs.sort((a, b) => load(b.id) - load(a.id))[0]
})()
export const ROLE_USER: Record<RoleName, string> = {
  Admin: 'Sriram Admin', 'Call Center': 'Neha Kulkarni', 'Service Center': 'Skill Services', Technician: OWN_TECH?.name ?? 'Technician', Branch: 'Arjun Patil',
  Manager: 'Ritu Malhotra', Warehouse: 'Bhiwandi Warehouse', Claims: 'Kavita Desai', Auditor: 'Meena Iyer', Dealer: 'Croma Baner',
}

function ev(by: string, kind: TicketEvent['kind'], text: string, from?: TicketStatus, to?: TicketStatus): TicketEvent {
  return { id: uid('ev'), at: now(), by, kind, text, from, to }
}

export const ALLOWED: Record<TicketStatus, TicketStatus[]> = {
  'Order Created': ['Scheduled', 'Cancelled'],
  Scheduled: ['Repair In Progress', 'Customer Not Reachable', 'Door Locked', 'Scheduled', 'Cancelled'],
  'Repair In Progress': ['Job Done', 'Parts Not Available', 'Customer Not Reachable', 'Door Locked', 'OTP Denied', 'Estimate Not Approved', 'Standby Provided'],
  'Parts Not Available': ['Repair In Progress'],
  'Customer Not Reachable': ['Scheduled', 'Cancelled'],
  'Door Locked': ['Scheduled', 'Cancelled'],
  'OTP Denied': ['Repair In Progress', 'Cancelled'],
  'Estimate Not Approved': ['Repair In Progress', 'Cancelled'],
  'Standby Provided': ['Repair In Progress', 'Parts Not Available'],
  'Job Done': ['Closed'],
  Closed: [],
  Cancelled: [],
}

export const useStore = create<State>()(
  persist(
    (set, get) => {
      const patchTicket = (id: string, fn: (t: Ticket) => Ticket) => set((s) => ({ tickets: s.tickets.map((t) => (t.id === id ? fn(t) : t)) }))
      const actor = () => get().userName
      return {
        ...seedData(),
        role: 'Admin',
        userName: ROLE_USER.Admin,
        toasts: [],
        setRole: (r) => set({ role: r, userName: ROLE_USER[r] }),
        signedIn: false,
        signIn: (r) => set({ role: r, userName: ROLE_USER[r], signedIn: true }),
        signOut: () => set({ signedIn: false }),
        toast: (text, tone = 'success') => {
          const id = uid('t')
          set((s) => ({ toasts: [...s.toasts, { id, text, tone }] }))
          setTimeout(() => get().dismiss(id), 3500)
        },
        dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
        reset: () => set({ ...seedData() }),

        createCustomer: (c) => {
          const branch = seed.branches.find((b) => c.pincode.startsWith({ PUN: '4110', MUM: '4000', DEL: '1100', BLR: '5600', HYD: '5000', CHN: '6000' }[b.code]!))
          const cust: Customer = { ...c, id: uid('cu'), createdAt: now(), branchCode: branch?.code ?? 'PUN' }
          set((s) => ({ customers: [cust, ...s.customers] }))
          return cust
        },
        requestCallback: (mobile, source) => set((s) => {
          if (s.callbacks.some((callback) => callback.mobile === mobile)) return s
          return { callbacks: [{ mobile, source, requestedAt: now() }, ...s.callbacks] }
        }),
        addAsset: (a) => {
          const asset: Asset = { ...a, id: uid('as') }
          set((s) => ({ assets: [asset, ...s.assets] }))
          return asset
        },
        updateAsset: (id, patch) => set((s) => ({ assets: s.assets.map((a) => (a.id === id ? { ...a, ...patch } : a)) })),

        createTicket: (input) => {
          const s = get()
          const dup = s.tickets.find((t) => t.assetId === input.assetId && t.callType === input.callType && !['Closed', 'Cancelled'].includes(t.status))
          if (dup) return { duplicate: dup }
          const cust = s.customers.find((c) => c.id === input.customerId)!
          const asset = s.assets.find((a) => a.id === input.assetId)!
          const sc = s.serviceCenters.find((x) => x.id === input.scId)!
          const d = new Date()
          const prefix = `${cust.branchCode}${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
          const seq = s.tickets.filter((t) => t.number.startsWith(prefix)).map((t) => Number(t.number.slice(prefix.length))).reduce((m, n) => Math.max(m, n), 1000) + 1
          const hours = seed.SLA_HOURS[input.callType] * (input.priority === 'Critical' ? 0.5 : 1)
          const t: Ticket = {
            id: uid('tk'),
            number: prefix + seq,
            customerId: cust.id,
            assetId: asset.id,
            callType: input.callType,
            source: input.source,
            status: 'Order Created',
            priority: input.priority,
            symptom: input.symptom,
            description: input.description,
            scId: sc.id,
            branchCode: cust.branchCode,
            warranty: productWarranty(asset, wctx(get())).status,
            createdAt: now(),
            slaDueAt: new Date(Date.now() + hours * 3_600_000).toISOString(),
            happyCode: String(1000 + Math.floor(Math.random() * 9000)),
            unhappyCode: String(1000 + Math.floor(Math.random() * 9000)),
            notes: [],
            attachments: [],
            reminders: [],
            events: [
              ev(actor(), 'status', `Ticket created via ${input.source}`, undefined, 'Order Created'),
              ev('System', 'assignment', `Auto-assigned to ${sc.name} (pincode ${cust.pincode})`),
              ev('System', 'notification', 'SMS sent to customer: ticket registered'),
            ],
          }
          set((st) => ({
            tickets: [t, ...st.tickets],
            callbacks: st.callbacks.filter((callback) => callback.mobile !== cust.mobile),
          }))
          return t
        },

        changeStatus: (ticketId, to, extra = {}) => {
          const t = get().tickets.find((x) => x.id === ticketId)!
          const asset = get().assets.find((a) => a.id === t.assetId)!
          if (t.status === 'Closed' || t.status === 'Cancelled') return 'This ticket is already final'
          if (to === 'Job Done' && !asset.serial && !extra.serial) return 'Serial number is mandatory before Job Done'
          if (to === 'Closed') {
            if (extra.closureCode !== t.happyCode && extra.closureCode !== t.unhappyCode) return 'Invalid closure code. Ask the customer for the code sent by SMS.'
          }
          if (to === 'Repair In Progress' && t.status === 'Parts Not Available') {
            const po = get().sparePOs.find((p) => p.ticketId === t.id && !['Rejected', 'GRN Done', 'Consumed'].includes(p.status))
            if (po) return `Spare PO ${po.number} is "${po.status}" — GRN required first`
          }
          if (extra.serial) get().updateAsset(asset.id, { serial: extra.serial })
          const events: TicketEvent[] = [ev(actor(), 'status', `Status changed to ${to}${extra.remark ? ` — ${extra.remark}` : ''}`, t.status, to)]
          let closureCode: Ticket['closureCode']
          if (to === 'Customer Not Reachable') events.push(ev('System', 'notification', 'SMS + WhatsApp sent: "We tried to reach you, please call back the service center"'))
          if (to === 'Job Done') events.push(ev('System', 'notification', `Happy / Unhappy closure codes sent to customer by SMS`))
          if (to === 'Cancelled') events.push(ev('System', 'notification', 'SMS sent to customer: ticket cancelled'))
          if (to === 'Closed' || to === 'Cancelled') {
            const received = get().sparePOs.filter((p) => p.ticketId === t.id && p.status === 'GRN Done')
            const stock = [...(t.stockReservations ?? []), ...received.flatMap((p) => p.lines.map((line) => ({
              scId: p.scId, partId: line.partId, qty: line.qty,
            })))]
            if (stock.length) {
              const consume = to === 'Closed'
              const poIds = new Set(received.map((p) => p.id))
              set((s) => ({
                sparePOs: consume ? s.sparePOs.map((p) => poIds.has(p.id) ? { ...p, status: 'Consumed', consumedAt: now() } : p) : s.sparePOs,
                inventory: s.inventory.map((item) => {
                  const qty = stock.filter((l) => l.scId === item.scId && l.partId === item.partId).reduce((sum, l) => sum + l.qty, 0)
                  if (!qty) return item
                  return { ...item, qty: consume ? Math.max(0, item.qty - qty) : item.qty, reserved: Math.max(0, item.reserved - qty) }
                }),
                ledger: consume ? [...stock.map((l) => ({
                  id: uid('lg'), at: now(), scId: l.scId, partId: l.partId, delta: -l.qty, reason: 'Consumption' as const, ref: t.number,
                })), ...s.ledger] : s.ledger,
              }))
              events.push(ev('System', 'part', consume ? 'Reserved spare parts consumed at customer site' : 'Spare reservations released'))
            }
          }
          if (to === 'Closed') {
            closureCode = extra.closureCode === t.happyCode ? 'Happy' : 'Unhappy'
            events.push(ev('System', 'system', `Closure code verified (${closureCode})`))
            events.push(ev('System', 'notification', 'SMS + WhatsApp sent: ticket closed + NPS survey'))
            // claim
            const p = seed.products.find((x) => x.id === asset.productId)!
            const type: Claim['type'] | undefined =
              t.callType === 'Installation' && !p.installChargeable ? 'Free Installation'
              : t.callType === 'PMS' && t.warranty === 'AMC' ? 'AMC PMS'
              : t.callType === 'Complaint' && t.warranty === 'In Warranty' ? 'Warranty Repair'
              : t.callType === 'Complaint' && t.warranty === 'Extended Warranty' ? 'EW Repair' : undefined
            if (type) {
              const d = new Date()
              set((s) => ({ claims: [{ id: uid('cl'), ticketId: t.id, scId: t.scId, type, amount: { Installation: 450, Complaint: 550, PMS: 350, Demo: 250, Inspection: 300 }[t.callType], status: 'Pending Audit', month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` }, ...s.claims] }))
              events.push(ev('System', 'system', `Claim line created (${type}) — pending audit`))
            }
            if (closureCode === 'Unhappy') {
              const n = get().escalations.length + 1
              set((s) => ({ escalations: [{ id: uid('es'), number: `ESC-${String(n).padStart(5, '0')}`, ticketId: t.id, customerId: t.customerId, status: 'Open', owner: 'HO – Kavita Desai', createdAt: now() }, ...s.escalations] }))
              events.push(ev('System', 'system', 'Unhappy code — escalation case opened for HO'))
            }
          }
          patchTicket(ticketId, (x) => ({
            ...x,
            status: to,
            events: [...x.events, ...events],
            estimate: extra.estimate ?? x.estimate,
            standby: extra.standby ?? x.standby,
            cancelReason: extra.cancelReason ?? x.cancelReason,
            closureCode: closureCode ?? x.closureCode,
            stockReservations: to === 'Closed' || to === 'Cancelled' ? undefined : x.stockReservations,
            closedAt: to === 'Closed' || to === 'Cancelled' ? now() : x.closedAt,
          }))
          return null
        },
        addNote: (ticketId, text) => patchTicket(ticketId, (t) => ({ ...t, notes: [...t.notes, { id: uid('n'), at: now(), by: actor(), text }], events: [...t.events, ev(actor(), 'note', `Note added: ${text}`)] })),
        addAttachment: (ticketId, name, kind) => patchTicket(ticketId, (t) => ({ ...t, attachments: [...t.attachments, { id: uid('at'), name, kind, at: now(), by: actor(), sizeKb: Math.round(80 + Math.random() * 900) }] })),
        addReminder: (ticketId, at, text) => patchTicket(ticketId, (t) => ({ ...t, reminders: [...t.reminders, { id: uid('r'), at, text, done: false }], events: [...t.events, ev(actor(), 'system', `Reminder set for ${new Date(at).toLocaleString('en-IN')}: ${text}`)] })),
        proposeAppointment: (ticketId, date, slot) => {
          const otp = String(100000 + Math.floor(Math.random() * 900000))
          patchTicket(ticketId, (t) => ({
            ...t,
            appointment: { date, slot, otpConfirmed: false, reschedules: t.appointment ? t.appointment.reschedules + 1 : 0 },
            events: [...t.events, ev(actor(), 'appointment', `Appointment proposed for ${new Date(date).toDateString()} ${slot}`), ev('System', 'notification', `Appointment OTP sent to customer by SMS + WhatsApp`)],
          }))
          return otp
        },
        confirmAppointmentOtp: (ticketId) => {
          const t = get().tickets.find((x) => x.id === ticketId)!
          patchTicket(ticketId, (x) => ({
            ...x,
            status: x.status === 'Order Created' || x.status === 'Customer Not Reachable' || x.status === 'Door Locked' ? 'Scheduled' : x.status,
            appointment: x.appointment ? { ...x.appointment, otpConfirmed: true, confirmedAt: now() } : x.appointment,
            events: [...x.events, ev(actor(), 'appointment', 'Appointment confirmed with customer OTP'), ...(t.status !== 'Scheduled' && t.status !== 'Repair In Progress' ? [ev(actor(), 'status', 'Status changed to Scheduled', t.status, 'Scheduled')] : [])],
          }))
        },
        assignTechnician: (ticketId, techId) => {
          const tech = seed.technicians.find((t) => t.id === techId)
          patchTicket(ticketId, (t) => ({ ...t, technicianId: techId, events: [...t.events, ev(actor(), 'assignment', `Technician ${tech?.name} assigned`)] }))
        },
        reassignSC: (ticketId, scId) => {
          const sc = get().serviceCenters.find((s) => s.id === scId)
          patchTicket(ticketId, (t) => ({ ...t, scId, technicianId: undefined, events: [...t.events, ev(actor(), 'assignment', `Re-assigned to ${sc?.name}`)] }))
        },

        createPO: (ticketId, lines) => {
          const t = get().tickets.find((x) => x.id === ticketId)!
          const inventory = [...get().inventory]
          const reserved: NonNullable<Ticket['stockReservations']> = []
          const need: SparePO['lines'] = []
          for (const line of lines) {
            if (!Number.isInteger(line.qty) || line.qty <= 0) continue
            const index = inventory.findIndex((i) => i.scId === t.scId && i.partId === line.partId)
            const item = inventory[index]
            const qty = item ? Math.min(line.qty, Math.max(0, item.qty - item.reserved)) : 0
            if (qty > 0) {
              inventory[index] = { ...item, reserved: item.reserved + qty }
              reserved.push({ scId: t.scId, partId: line.partId, qty })
            }
            if (qty < line.qty) need.push({ ...line, qty: line.qty - qty })
          }
          const fromStock = [...new Set(reserved.map((line) => line.partId))]
          if (fromStock.length) {
            set((s) => ({
              inventory,
              tickets: s.tickets.map((x) => x.id === ticketId ? {
                ...x,
                stockReservations: [...(x.stockReservations ?? []), ...reserved],
                events: [...x.events, ev(actor(), 'part', `${reserved.reduce((sum, line) => sum + line.qty, 0)} unit(s) reserved from in-hand stock`)],
              } : x),
            }))
          }
          if (!need.length) return { fromStock }
          const n = get().sparePOs.length + 1
          const po: SparePO = { id: uid('po'), number: `PO-${t.branchCode}-${String(n).padStart(5, '0')}`, ticketId, scId: t.scId, lines: need, status: 'Pending L1', approvals: [], createdAt: now() }
          set((s) => ({ sparePOs: [po, ...s.sparePOs] }))
          if (t.status !== 'Parts Not Available') get().changeStatus(ticketId, 'Parts Not Available', { remark: `PO ${po.number}` })
          patchTicket(ticketId, (x) => ({ ...x, events: [...x.events, ev(actor(), 'part', `Spare PO ${po.number} raised (${need.length} line(s)) — pending L1 approval`)] }))
          return { po, fromStock }
        },
        approvePO: (poId, level, approve, remark) => {
          const po = get().sparePOs.find((p) => p.id === poId)!
          if (po.status !== (level === 'L1 Branch' ? 'Pending L1' : 'Pending L2')) return
          const status = !approve ? 'Rejected' : level === 'L1 Branch' ? 'Pending L2' : 'Approved'
          set((s) => ({ sparePOs: s.sparePOs.map((p) => (p.id === poId ? { ...p, status, approvals: [...p.approvals, { level, by: actor(), at: now(), decision: approve ? 'Approved' : 'Rejected', remark }] } : p)) }))
          patchTicket(po.ticketId, (t) => ({ ...t, events: [...t.events, ev(actor(), 'part', `${po.number} ${approve ? 'approved' : 'rejected'} at ${level}${remark ? ` — ${remark}` : ''}`)] }))
        },
        dispatchPO: (poId, courier, docket) => {
          const po = get().sparePOs.find((p) => p.id === poId)!
          if (po.status !== 'Approved') return
          set((s) => ({ sparePOs: s.sparePOs.map((p) => (p.id === poId ? { ...p, status: 'Dispatched', dispatch: { courier, docket, at: now(), sapInvoice: `SAP-${Math.floor(9_000_000 + Math.random() * 999_999)}` } } : p)) }))
          patchTicket(po.ticketId, (t) => ({ ...t, events: [...t.events, ev(actor(), 'part', `${po.number} dispatched via ${courier} (${docket})`)] }))
        },
        grnPO: (poId) => {
          const po = get().sparePOs.find((p) => p.id === poId)!
          if (po.status !== 'Dispatched') return
          const ticketStatus = get().tickets.find((t) => t.id === po.ticketId)?.status
          const reserveForTicket = ticketStatus !== 'Closed' && ticketStatus !== 'Cancelled'
          set((s) => {
            const inventory = [...s.inventory]
            for (const l of po.lines) {
              const i = inventory.findIndex((x) => x.scId === po.scId && x.partId === l.partId)
              const reserved = reserveForTicket ? l.qty : 0
              if (i >= 0) inventory[i] = { ...inventory[i], qty: inventory[i].qty + l.qty, reserved: inventory[i].reserved + reserved }
              else inventory.push({ scId: po.scId, partId: l.partId, qty: l.qty, reserved })
            }
            return {
              inventory,
              sparePOs: s.sparePOs.map((p) => (p.id === poId ? { ...p, status: 'GRN Done', grnAt: now() } : p)),
              ledger: [...po.lines.map((l) => ({ id: uid('lg'), at: now(), scId: po.scId, partId: l.partId, delta: l.qty, reason: 'GRN' as const, ref: po.number })), ...s.ledger],
            }
          })
          patchTicket(po.ticketId, (t) => ({ ...t, events: [...t.events, ev(actor(), 'part', `GRN done for ${po.number} — parts added to ASC inventory`)] }))
        },
        adjustStock: (scId, partId, delta) =>
          set((s) => {
            const exists = s.inventory.some((i) => i.scId === scId && i.partId === partId)
            return {
              inventory: exists ? s.inventory.map((i) => (i.scId === scId && i.partId === partId ? { ...i, qty: Math.max(0, i.qty + delta) } : i)) : [...s.inventory, { scId, partId, qty: Math.max(0, delta), reserved: 0 }],
              ledger: [{ id: uid('lg'), at: now(), scId, partId, delta, reason: 'Adjustment', ref: actor() }, ...s.ledger],
            }
          }),

        sellAmc: (assetId, planId, scId) => {
          const plan = get().amcPlans.find((p) => p.id === planId)!
          const asset = get().assets.find((a) => a.id === assetId)!
          const start = now()
          const c: AmcContract = {
            id: uid('amc'), number: `AMC${String(get().amcContracts.length + 1).padStart(6, '0')}`, planId, customerId: asset.customerId, assetId, scId,
            start, end: addMonths(start, plan.durationMonths), status: 'Active', amountPaid: plan.customerPrice, pmsGenerated: 0, nextPmsAt: addMonths(start, plan.pmsEveryMonths),
          }
          set((s) => ({ amcContracts: [c, ...s.amcContracts], assets: s.assets.map((a) => (a.id === assetId ? { ...a, amcId: c.id } : a)) }))
          return c
        },
        sellEw: (assetId, planId) => {
          const plan = seed.ewPlans.find((p) => p.id === planId)!
          const asset = get().assets.find((a) => a.id === assetId)!
          const product = seed.products.find((p) => p.id === asset.productId)!
          const start = addMonths(asset.dop, product.warrantyMonths)
          const c: EwContract = { id: uid('ewc'), number: `EW${String(get().ewContracts.length + 1).padStart(6, '0')}`, planId, customerId: asset.customerId, assetId, start, end: addMonths(start, plan.extraMonths), soldBy: get().role, amountPaid: plan.price }
          set((s) => ({ ewContracts: [c, ...s.ewContracts], assets: s.assets.map((a) => (a.id === assetId ? { ...a, ewId: c.id } : a)) }))
          return c
        },
        auditClaim: (claimId, approve, remark) => set((s) => ({ claims: s.claims.map((c) => (c.id === claimId ? { ...c, status: approve ? 'Approved' : 'Rejected', auditor: actor(), auditRemark: remark } : c)) })),
        billClaims: (scId, month) => {
          const ids = get().claims.filter((c) => c.scId === scId && c.month === month && c.status === 'Approved').map((c) => c.id)
          const billId = uid('bill')
          set((s) => ({ claims: s.claims.map((c) => (ids.includes(c.id) ? { ...c, status: 'Billed', billId } : c)) }))
          return ids.length
        },
        payClaims: (ids) => set((s) => ({ claims: s.claims.map((c) => (ids.includes(c.id) ? { ...c, status: 'Paid' } : c)) })),
        updateEscalation: (id, patch) => set((s) => ({ escalations: s.escalations.map((e) => (e.id === id ? { ...e, ...patch } : e)) })),
        generatePms: () => {
          const due = get().amcContracts.filter((c) => c.status === 'Active' && c.nextPmsAt && c.nextPmsAt <= addMonths(now(), 0.5))
          let n = 0
          for (const c of due) {
            const asset = get().assets.find((a) => a.id === c.assetId)
            if (!asset) continue
            const r = get().createTicket({ customerId: c.customerId, assetId: c.assetId, callType: 'PMS', source: 'Auto PMS', priority: 'Normal', symptom: 'Scheduled preventive maintenance', description: `AMC ${c.number} — PMS visit #${c.pmsGenerated + 1}`, scId: c.scId })
            if ('duplicate' in r) continue
            n++
            const plan = get().amcPlans.find((p) => p.id === c.planId)!
            set((s) => ({ amcContracts: s.amcContracts.map((x) => (x.id === c.id ? { ...x, pmsGenerated: x.pmsGenerated + 1, nextPmsAt: addMonths(x.nextPmsAt!, plan.pmsEveryMonths) < x.end ? addMonths(x.nextPmsAt!, plan.pmsEveryMonths) : undefined } : x)) }))
          }
          return n
        },

        toggleUser: (id) => set((s) => ({ users: s.users.map((u) => (u.id === id ? { ...u, active: !u.active } : u)) })),
        addUser: (u) => set((s) => ({ users: [{ ...u, id: uid('u'), lastLogin: now() }, ...s.users] })),
        addImportJob: (j) => set((s) => ({ importJobs: [{ ...j, id: uid('ij'), at: now(), by: actor() }, ...s.importJobs] })),
        toggleSC: (id) => set((s) => ({ serviceCenters: s.serviceCenters.map((x) => (x.id === id ? { ...x, active: !x.active } : x)) })),
      }
    },
    {
      name: 'fieldflow-demo-v2',
      storage: createJSONStorage(() => ({
        getItem: (k) => localStorage.getItem(k),
        setItem: (k, v) => { try { localStorage.setItem(k, v) } catch { /* quota exceeded — keep working in memory */ } },
        removeItem: (k) => localStorage.removeItem(k),
      })),
      partialize: (s) => { const { toasts: _t, ...rest } = s; void _t; return rest },
    },
  ),
)

export function wctx(s: Pick<Data, 'amcContracts' | 'amcPlans' | 'ewContracts'>): WarrantyContext {
  const idx = <T extends { id: string }>(a: T[]) => Object.fromEntries(a.map((x) => [x.id, x])) as Record<string, T>
  return { products: idx(seed.products), ewContracts: idx(s.ewContracts), ewPlans: idx(seed.ewPlans), amcContracts: idx(s.amcContracts), amcPlans: idx(s.amcPlans) }
}

// ---------- lookups (static masters) ----------
export const lookup = {
  product: (id: string) => seed.products.find((p) => p.id === id),
  category: (id: string) => seed.categories.find((c) => c.id === id),
  brand: (id: string) => seed.brands.find((b) => b.id === id),
  part: (id: string) => seed.spareParts.find((p) => p.id === id),
  tech: (id?: string) => (id ? seed.technicians.find((t) => t.id === id) : undefined),
  branch: (code: string) => seed.branches.find((b) => b.code === code),
}
