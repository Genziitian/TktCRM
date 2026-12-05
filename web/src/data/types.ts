export type ID = string

export interface Brand { id: ID; name: string; color: string }
export interface Category { id: ID; brandId: ID; name: string }
export interface Product {
  id: ID
  code: string // FG code
  name: string
  brandId: ID
  categoryId: ID
  warrantyMonths: number
  installChargeable: boolean
  mrp: number
}
export interface SparePart {
  id: ID
  code: string
  name: string
  warrantyMonths: number
  mrp: number
  ascPrice: number
  productIds: ID[]
}
export interface Branch { code: string; name: string; state: string }
export interface ServiceCenter {
  id: ID
  code: string
  name: string
  branchCode: string
  city: string
  owner: string
  phone: string
  email: string
  gstin: string
  rating: number
  categoryIds: ID[]
  pincodes: string[]
  active: boolean
}
export interface Technician {
  id: ID
  name: string
  scId: ID
  phone: string
  type: 'Own' | 'Third-party'
  skills: ID[]
  active: boolean
}
export interface Customer {
  id: ID
  name: string
  mobile: string
  altMobile?: string
  email?: string
  address: string
  city: string
  pincode: string
  branchCode: string
  createdAt: string
}
export interface Asset {
  id: ID
  customerId: ID
  productId: ID
  serial?: string
  dop: string // date of purchase
  dealer: string
  invoiceNo?: string
  ewId?: ID
  amcId?: ID
}

export type CallType = 'Installation' | 'Complaint' | 'PMS' | 'Demo' | 'Inspection'
export type Source = 'Call Center' | 'WhatsApp' | 'Voice Bot' | 'Website' | 'Dealer Portal' | 'Auto PMS'
export type TicketStatus =
  | 'Order Created'
  | 'Scheduled'
  | 'Repair In Progress'
  | 'Parts Not Available'
  | 'Customer Not Reachable'
  | 'Door Locked'
  | 'OTP Denied'
  | 'Estimate Not Approved'
  | 'Standby Provided'
  | 'Job Done'
  | 'Closed'
  | 'Cancelled'
export type WarrantyStatus = 'In Warranty' | 'Extended Warranty' | 'AMC' | 'Out of Warranty'
export type Priority = 'Low' | 'Normal' | 'High' | 'Critical'

export interface TicketEvent {
  id: ID
  at: string
  by: string
  kind: 'status' | 'note' | 'notification' | 'appointment' | 'assignment' | 'part' | 'system'
  text: string
  from?: TicketStatus
  to?: TicketStatus
}
export interface TicketNote { id: ID; at: string; by: string; text: string }
export interface Attachment { id: ID; name: string; kind: 'Invoice' | 'Photo' | 'Job Sheet' | 'Warranty Card' | 'Escalation Form' | 'Other'; at: string; by: string; sizeKb: number }
export interface Appointment {
  date: string
  slot: string
  otpConfirmed: boolean
  confirmedAt?: string
  dayOfVisitConfirmed?: 'Yes' | 'Reschedule' | 'No response'
  reschedules: number
}
export interface Reminder { id: ID; at: string; text: string; done: boolean }

export interface Ticket {
  id: ID
  number: string
  customerId: ID
  assetId: ID
  callType: CallType
  source: Source
  status: TicketStatus
  priority: Priority
  symptom: string
  description: string
  scId: ID
  technicianId?: ID
  branchCode: string
  warranty: WarrantyStatus
  createdAt: string
  slaDueAt: string
  closedAt?: string
  appointment?: Appointment
  closureCode?: 'Happy' | 'Unhappy'
  happyCode: string
  unhappyCode: string
  estimate?: number
  standby?: { product: string; serial: string; givenAt: string }
  notes: TicketNote[]
  events: TicketEvent[]
  attachments: Attachment[]
  reminders: Reminder[]
  stockReservations?: { scId: ID; partId: ID; qty: number }[]
  cancelReason?: string
}

export type POStatus = 'Pending L1' | 'Pending L2' | 'Approved' | 'Dispatched' | 'GRN Done' | 'Consumed' | 'Rejected'
export interface POLine { partId: ID; qty: number; warrantyStatus: 'In Warranty' | 'Out of Warranty'; unitPrice: number }
export interface Approval { level: 'L1 Branch' | 'L2 Manager'; by: string; at: string; decision: 'Approved' | 'Rejected'; remark?: string }
export interface SparePO {
  id: ID
  number: string
  ticketId: ID
  scId: ID
  lines: POLine[]
  status: POStatus
  approvals: Approval[]
  createdAt: string
  dispatch?: { courier: string; docket: string; at: string; sapInvoice?: string }
  grnAt?: string
  consumedAt?: string
}

export interface InventoryItem { scId: ID; partId: ID; qty: number; reserved: number }
export interface LedgerEntry { id: ID; at: string; scId: ID; partId: ID; delta: number; reason: 'GRN' | 'Consumption' | 'Adjustment' | 'Return' | 'Opening'; ref?: string }

export interface AmcPlan {
  id: ID
  slab: string
  name: string
  categoryId: ID
  durationMonths: number
  customerPrice: number
  ascPrice: number
  pmsEveryMonths: number
  coveredPartIds: ID[]
  specialServices: string[]
  active: boolean
}
export interface AmcContract {
  id: ID
  number: string
  planId: ID
  customerId: ID
  assetId: ID
  scId: ID
  start: string
  end: string
  status: 'Active' | 'Expired' | 'Cancelled'
  amountPaid: number
  pmsGenerated: number
  nextPmsAt?: string
}
export interface EwPlan { id: ID; name: string; categoryIds: ID[]; extraMonths: number; price: number; excludedPartIds: ID[] }
export interface EwContract {
  id: ID
  number: string
  planId: ID
  customerId: ID
  assetId: ID
  start: string
  end: string
  soldBy: string
  amountPaid: number
}

export type ClaimStatus = 'Pending Audit' | 'Approved' | 'Rejected' | 'Billed' | 'Paid'
export interface Claim {
  id: ID
  ticketId: ID
  scId: ID
  type: 'Free Installation' | 'Warranty Repair' | 'AMC PMS' | 'EW Repair' | 'Travel'
  amount: number
  status: ClaimStatus
  month: string // YYYY-MM
  auditor?: string
  auditRemark?: string
  billId?: ID
}
export interface RateCard { id: ID; callType: CallType; categoryId: ID; warranty: WarrantyStatus; amount: number }

export interface Escalation {
  id: ID
  number: string
  ticketId: ID
  customerId: ID
  status: 'Open' | 'Contacted' | 'Action Taken' | 'Resolved'
  owner: string
  createdAt: string
  reason?: string
  action?: string
  npsAfter?: number
}

export type RoleName = 'Admin' | 'Call Center' | 'Service Center' | 'Technician' | 'Branch' | 'Manager' | 'Warehouse' | 'Claims' | 'Auditor' | 'Dealer'
export interface User {
  id: ID
  name: string
  email: string
  role: RoleName
  scope: string
  active: boolean
  lastLogin: string
}
export interface Role { name: RoleName; description: string; privileges: string[]; reports: string[] }

export interface ImportJob {
  id: ID
  type: string
  file: string
  rows: number
  errors: number
  status: 'Completed' | 'Completed with errors' | 'Failed' | 'Processing'
  by: string
  at: string
}
export interface TrainingVideo { id: ID; title: string; folder: string; durationMin: number; roles: RoleName[]; views: number; mandatory: boolean; uploadedAt: string }
export interface NotificationTemplate { id: ID; event: string; channel: 'SMS' | 'WhatsApp' | 'Email'; body: string; active: boolean }
export interface SlaRule { id: ID; callType: CallType; tier: 'Metro' | 'Tier 2' | 'Rural'; hours: number }
