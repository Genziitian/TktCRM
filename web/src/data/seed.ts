import type {
  AmcContract, AmcPlan, Asset, Attachment, Branch, Brand, CallType, Category, Claim, Customer, EwContract, EwPlan,
  Escalation, ImportJob, InventoryItem, LedgerEntry, NotificationTemplate, POStatus, Priority, Product, RateCard, Role,
  ServiceCenter, SlaRule, Source, SparePart, SparePO, Technician, Ticket, TicketEvent, TicketStatus, TrainingVideo, User,
} from './types'
import { addMonths, DAY, productWarranty, type WarrantyContext } from '../lib/utils'

// ---------- deterministic RNG ----------
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = mulberry32(20261204)
const ri = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)]
const chance = (p: number) => rand() < p
function weighted<T>(items: [T, number][]): T {
  const total = items.reduce((s, [, w]) => s + w, 0)
  let r = rand() * total
  for (const [v, w] of items) {
    r -= w
    if (r <= 0) return v
  }
  return items[items.length - 1][0]
}
const pad = (n: number, w = 4) => String(n).padStart(w, '0')
let idc = 0
const nid = (p: string) => `${p}${++idc}`

// ---------- reference lists ----------
const FIRST = ['Aarav', 'Vihaan', 'Aditya', 'Arjun', 'Rohan', 'Kabir', 'Ishaan', 'Rahul', 'Amit', 'Sanjay', 'Vikram', 'Suresh', 'Rajesh', 'Manoj', 'Karan', 'Nikhil', 'Pranav', 'Siddharth', 'Ananya', 'Diya', 'Priya', 'Sneha', 'Kavya', 'Pooja', 'Neha', 'Meera', 'Isha', 'Riya', 'Shreya', 'Anjali', 'Lakshmi', 'Divya', 'Sunita', 'Geeta', 'Farhan', 'Imran', 'Zoya', 'Ayesha', 'Harpreet', 'Gurpreet', 'Joseph', 'Maria', 'Deepak', 'Ganesh', 'Venkat', 'Srinivas', 'Lavanya', 'Revathi']
const LAST = ['Sharma', 'Verma', 'Patil', 'Deshmukh', 'Kulkarni', 'Joshi', 'Iyer', 'Nair', 'Reddy', 'Rao', 'Gupta', 'Agarwal', 'Mehta', 'Shah', 'Khan', 'Singh', 'Kaur', 'Fernandes', 'Menon', 'Pillai', 'Chatterjee', 'Banerjee', 'Das', 'Mishra', 'Pandey', 'Yadav', 'Naidu', 'Gowda', 'Shetty', 'Kapoor']
const STREETS = ['MG Road', 'Link Road', 'Station Road', 'FC Road', 'Baner Road', 'Linking Road', 'Lajpat Nagar', 'Indiranagar 100ft Rd', 'Jubilee Hills Rd 36', 'Anna Salai', 'Koregaon Park Ln 5', 'Hiranandani Gardens', 'Sector 21', 'HSR Layout Sec 2', 'Banjara Hills Rd 12', 'T Nagar', 'Kothrud', 'Andheri West', 'Dwarka Sec 10', 'Whitefield Main Rd']
const SOCIETIES = ['Green Valley', 'Sunshine Residency', 'Lake View Apts', 'Palm Grove', 'Silver Oak', 'Royal Enclave', 'Orchid Towers', 'Shanti Niketan', 'Blue Ridge', 'Prestige Park']
const DEALERS = ['Reliance Digital', 'Croma', 'Vijay Sales', 'Amazon', 'Flipkart', 'Local Dealer – Sai Electronics', 'Local Dealer – Kitchen World', 'Brand Store', 'Pai International', 'Girias']

export const branches: Branch[] = [
  { code: 'PUN', name: 'Pune', state: 'Maharashtra' },
  { code: 'MUM', name: 'Mumbai', state: 'Maharashtra' },
  { code: 'DEL', name: 'Delhi NCR', state: 'Delhi' },
  { code: 'BLR', name: 'Bengaluru', state: 'Karnataka' },
  { code: 'HYD', name: 'Hyderabad', state: 'Telangana' },
  { code: 'CHN', name: 'Chennai', state: 'Tamil Nadu' },
]
const PIN_PREFIX: Record<string, string> = { PUN: '4110', MUM: '4000', DEL: '1100', BLR: '5600', HYD: '5000', CHN: '6000' }
const branchPincodes = (code: string) => Array.from({ length: 30 }, (_, i) => PIN_PREFIX[code] + pad(i + 1, 2))

// ---------- brands / categories / products ----------
export const brands: Brand[] = [
  { id: 'b1', name: 'Aurelia', color: '#db2777' },
  { id: 'b2', name: 'PureNova', color: '#0ea5e9' },
  { id: 'b3', name: 'Kitchora', color: '#f59e0b' },
  { id: 'b4', name: 'Hearthline', color: '#10b981' },
]
export const categories: Category[] = [
  { id: 'c1', brandId: 'b1', name: 'Kitchen Appliances' },
  { id: 'c2', brandId: 'b1', name: 'Bathroom Appliances' },
  { id: 'c3', brandId: 'b1', name: 'Healthcare' },
  { id: 'c4', brandId: 'b2', name: 'Water Purifiers' },
  { id: 'c5', brandId: 'b3', name: 'Kitchen Appliances' },
  { id: 'c6', brandId: 'b3', name: 'Small Appliances' },
  { id: 'c7', brandId: 'b4', name: 'Built-in Appliances' },
  { id: 'c8', brandId: 'b4', name: 'Bathroom Appliances' },
]

type PType = 'Chimney' | 'Hob' | 'Built-in Oven' | 'Dishwasher' | 'Water Heater' | 'Air Purifier' | 'RO Purifier' | 'UV Purifier' | 'Mixer Grinder' | 'Microwave' | 'Coffee Machine' | 'Refrigerator'
const PRODUCT_DEFS: [string, PType, string[], number, boolean, [number, number]][] = [
  // categoryId, type, model names, warranty months, install chargeable, price range
  ['c1', 'Chimney', ['Hood Pro 60', 'Hood Pro 90', 'Auto-Clean 90 BLDC', 'Island Glass 90', 'Slim Curve 60'], 12, true, [14000, 48000]],
  ['c1', 'Hob', ['Glass Hob 3B', 'Glass Hob 4B', 'Brass Burner 5B'], 24, true, [9000, 32000]],
  ['c1', 'Built-in Oven', ['BI Oven 72L', 'BI Steam Oven 45L'], 24, true, [38000, 95000]],
  ['c1', 'Dishwasher', ['DW 12 Place', 'DW 14 Place Pro'], 24, true, [32000, 62000]],
  ['c2', 'Water Heater', ['Geyser Classic 15L', 'Geyser Digi 25L', 'Instant 3L'], 24, true, [6000, 18000]],
  ['c3', 'Air Purifier', ['AirPure 300', 'AirPure 500 HEPA'], 12, false, [9000, 26000]],
  ['c4', 'RO Purifier', ['AquaRO 7L', 'AquaRO+UV 8L', 'AquaRO Alkaline 10L', 'AquaRO Copper 7L'], 12, false, [11000, 28000]],
  ['c4', 'UV Purifier', ['AquaUV Wall 6L', 'AquaUV Counter 4L'], 12, false, [7000, 13000]],
  ['c5', 'Chimney', ['Classic 60 Baffle', 'Filterless 90'], 12, true, [9000, 24000]],
  ['c5', 'Hob', ['Toughened Glass 2B', 'Toughened Glass 4B'], 12, true, [5000, 15000]],
  ['c6', 'Mixer Grinder', ['PowerMix 750W', 'PowerMix 1000W'], 24, false, [3500, 8000]],
  ['c6', 'Microwave', ['Convection 28L', 'Solo 20L'], 12, false, [7000, 19000]],
  ['c7', 'Coffee Machine', ['Barista BI 45'], 24, true, [120000, 165000]],
  ['c7', 'Refrigerator', ['BI French Door 540L', 'BI Single Door 310L'], 24, true, [140000, 260000]],
  ['c8', 'Water Heater', ['Storage 25L Titan', 'Storage 15L Titan'], 36, true, [9000, 16000]],
]
const PART_DEFS: Record<PType, [string, number, number][]> = {
  // name, warranty months, mrp
  Chimney: [['Suction Motor', 60, 4200], ['Glass Panel', 120, 3100], ['Control PCB', 24, 2600], ['Baffle Filter', 0, 950], ['LED Lamp', 0, 380], ['Touch Panel', 24, 1900]],
  Hob: [['Brass Burner', 60, 1400], ['Toughened Glass Top', 0, 3800], ['Ignition Switch', 12, 650], ['Knob Set', 0, 420], ['Gas Valve', 24, 1100]],
  'Built-in Oven': [['Heating Element', 24, 2900], ['Door Glass', 0, 3400], ['Thermostat', 12, 1500], ['Control PCB', 24, 5200], ['Convection Fan', 24, 2200]],
  Dishwasher: [['Drain Pump', 24, 3300], ['Main PCB', 24, 7800], ['Spray Arm', 12, 1200], ['Door Seal', 0, 900], ['Heater Element', 24, 2800]],
  'Water Heater': [['Heating Element', 24, 950], ['Inner Tank', 60, 5200], ['Thermostat', 12, 520], ['Safety Valve', 12, 380], ['Anode Rod', 0, 450]],
  'Air Purifier': [['HEPA Filter', 0, 2400], ['Fan Motor', 24, 2900], ['Control PCB', 12, 2100], ['Carbon Pre-filter', 0, 700]],
  'RO Purifier': [['RO Membrane', 0, 2200], ['Booster Pump', 12, 2400], ['SMPS Adapter', 12, 900], ['UV Lamp', 0, 750], ['Sediment Cartridge', 0, 350], ['Solenoid Valve', 12, 480]],
  'UV Purifier': [['UV Lamp', 0, 750], ['UV Ballast', 12, 1100], ['Carbon Cartridge', 0, 450]],
  'Mixer Grinder': [['Motor Assembly', 24, 2100], ['Jar Coupler', 0, 180], ['Blade Assembly', 6, 450], ['Speed Switch', 12, 260]],
  Microwave: [['Magnetron', 36, 3200], ['Control PCB', 12, 2700], ['Turntable Motor', 12, 650], ['Door Latch', 0, 300]],
  'Coffee Machine': [['Water Pump', 12, 6400], ['Heating Block', 24, 9800], ['Brew Unit', 12, 7200]],
  Refrigerator: [['Compressor', 120, 18500], ['Thermostat', 12, 1600], ['Door Gasket', 0, 2400], ['Main PCB', 24, 9200], ['Fan Motor', 24, 2600]],
}

export const products: Product[] = []
const productType: Record<string, PType> = {}
let fg = 1001
for (const [categoryId, type, models, wm, inst, [lo, hi]] of PRODUCT_DEFS) {
  const cat = categories.find((c) => c.id === categoryId)!
  const brand = brands.find((b) => b.id === cat.brandId)!
  for (const m of models) {
    const id = nid('p')
    productType[id] = type
    products.push({
      id,
      code: `FG-${brand.name.slice(0, 2).toUpperCase()}${type.slice(0, 2).toUpperCase()}-${fg++}`,
      name: `${brand.name} ${type} ${m}`,
      brandId: brand.id,
      categoryId,
      warrantyMonths: wm,
      installChargeable: inst,
      mrp: Math.round(ri(lo, hi) / 100) * 100 - 10,
    })
  }
}
export const spareParts: SparePart[] = []
let sp = 5001
for (const type of Object.keys(PART_DEFS) as PType[]) {
  const pids = products.filter((p) => productType[p.id] === type).map((p) => p.id)
  for (const [name, wm, mrp] of PART_DEFS[type]) {
    spareParts.push({
      id: nid('sp'),
      code: `SP-${type.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase()}-${sp++}`,
      name: `${name} (${type})`,
      warrantyMonths: wm,
      mrp,
      ascPrice: Math.round(mrp * 0.78),
      productIds: pids,
    })
  }
}
export const partsForProduct = (productId: string) => spareParts.filter((s) => s.productIds.includes(productId))

// ---------- service centers & technicians ----------
const SC_NAMES = ['Skill Services', 'Shree Sai Home Care', 'Prompt Appliance Care', 'Om Sai Enterprises', 'TechServe Solutions', 'HomeFix Associates', 'Metro Service Point', 'Reliable Care Agency', 'Ganesh Electricals', 'QuickServ Hub', 'Star Appliance Clinic', 'Prime Service Co.', 'Balaji Technical Services', 'UrbanCare Services', 'Annapurna Services', 'Coastal Home Services', 'Swift Repair Works', 'Sunrise Enterprises']
export const serviceCenters: ServiceCenter[] = []
let sci = 0
for (const b of branches) {
  const pins = branchPincodes(b.code)
  for (let k = 0; k < 3; k++) {
    const name = SC_NAMES[sci++]
    // SC k=0: kitchen/built-in, k=1: water/health/small, k=2: everything for half the pins
    const cats = k === 0 ? ['c1', 'c5', 'c7', 'c2', 'c8'] : k === 1 ? ['c3', 'c4', 'c6'] : categories.map((c) => c.id)
    const pinset = k === 2 ? pins.slice(15) : k === 0 ? pins.slice(0, 15) : pins
    serviceCenters.push({
      id: nid('sc'),
      code: `ASC-${b.code}-${pad(k + 1, 2)}`,
      name,
      branchCode: b.code,
      city: b.name,
      owner: `${pick(FIRST)} ${pick(LAST)}`,
      phone: `9${ri(100000000, 999999999)}`,
      email: name.toLowerCase().replace(/[^a-z]+/g, '.') + '@asc.example.in',
      gstin: `27${String.fromCharCode(65 + ri(0, 25))}${String.fromCharCode(65 + ri(0, 25))}PC${ri(1000, 9999)}R1Z${ri(1, 9)}`,
      rating: Math.round((3.4 + rand() * 1.5) * 10) / 10,
      categoryIds: cats,
      pincodes: pinset,
      active: true,
    })
  }
}
export const technicians: Technician[] = []
for (const sc of serviceCenters) {
  const n = ri(2, 4)
  for (let i = 0; i < n; i++) {
    technicians.push({
      id: nid('t'),
      name: `${pick(FIRST.slice(0, 18).concat(FIRST.slice(34, 46)))} ${pick(LAST)}`,
      scId: sc.id,
      phone: `8${ri(100000000, 999999999)}`,
      type: chance(0.7) ? 'Own' : 'Third-party',
      skills: sc.categoryIds,
      active: chance(0.95),
    })
  }
}

/** Pincode × category routing → service center. */
export function routeServiceCenter(pincode: string, categoryId: string, scs = serviceCenters): ServiceCenter | undefined {
  const candidates = scs.filter((s) => s.active && s.pincodes.includes(pincode) && s.categoryIds.includes(categoryId))
  return candidates.sort((a, b) => b.rating - a.rating)[0]
}

// ---------- customers & assets ----------
const NOW = Date.now()
const iso = (t: number) => new Date(t).toISOString()
export const customers: Customer[] = []
export const assets: Asset[] = []
for (let i = 0; i < 420; i++) {
  const b = weighted<Branch>(branches.map((br, idx) => [br, [26, 22, 18, 14, 11, 9][idx]]))
  const first = pick(FIRST)
  const last = pick(LAST)
  const pin = pick(branchPincodes(b.code))
  const c: Customer = {
    id: nid('cu'),
    name: `${first} ${last}`,
    mobile: `${pick(['9', '8', '7'])}${ri(100000000, 999999999)}`,
    altMobile: chance(0.3) ? `9${ri(100000000, 999999999)}` : undefined,
    email: chance(0.7) ? `${first}.${last}${ri(1, 99)}@mail.example`.toLowerCase() : undefined,
    address: `${pick(['Flat', 'House', 'Villa', 'B-wing'])} ${ri(1, 1200)}, ${pick(SOCIETIES)}, ${pick(STREETS)}`,
    city: b.name,
    pincode: pin,
    branchCode: b.code,
    createdAt: iso(NOW - ri(10, 1800) * DAY),
  }
  customers.push(c)
  const n = weighted([[1, 55], [2, 30], [3, 15]])
  for (let k = 0; k < n; k++) {
    const p = pick(products)
    const dop = iso(NOW - ri(5, 1700) * DAY)
    assets.push({
      id: nid('as'),
      customerId: c.id,
      productId: p.id,
      serial: chance(0.8) ? `${p.code.slice(3, 7)}${ri(22, 26)}${pad(ri(1, 52), 2)}${ri(100000, 999999)}` : undefined,
      dop: dop < c.createdAt ? c.createdAt : dop,
      dealer: pick(DEALERS),
      invoiceNo: chance(0.75) ? `INV/${ri(24, 26)}/${ri(10000, 99999)}` : undefined,
    })
  }
}

// ---------- AMC & EW ----------
const catType = (catId: string) => products.find((p) => p.categoryId === catId)
export const amcPlans: AmcPlan[] = []
let slab = 101
for (const cat of categories) {
  const sample = catType(cat.id)
  if (!sample) continue
  const t = productType[sample.id]
  const parts = spareParts.filter((s) => s.productIds.includes(sample.id))
  const consumables = parts.filter((p) => p.warrantyMonths === 0).map((p) => p.id)
  for (const [dur, visits] of [[12, 2], [24, 4], [12, 3]] as const) {
    const base = Math.round((sample.mrp * (dur === 24 ? 0.16 : 0.09) * (visits === 3 ? 1.25 : 1)) / 100) * 100 - 1
    amcPlans.push({
      id: nid('ap'),
      slab: `AMC-SLB-${slab++}`,
      name: `${brands.find((b) => b.id === cat.brandId)!.name} ${t} ${dur / 12}Y ${visits} Service${visits === 3 ? ' Plus' : ''}`,
      categoryId: cat.id,
      durationMonths: dur,
      customerPrice: Math.max(base, 999),
      ascPrice: Math.round(Math.max(base, 999) * 0.8),
      pmsEveryMonths: dur / visits,
      coveredPartIds: visits === 3 ? consumables : consumables.slice(0, 1),
      specialServices: visits === 3 ? ['Deep cleaning', 'Free visit charges', 'Priority 24h TAT'] : ['Free visit charges'],
      active: true,
    })
  }
}
export const ewPlans: EwPlan[] = [
  { id: 'ew1', name: 'Extended Warranty +1 Year', categoryIds: categories.map((c) => c.id), extraMonths: 12, price: 1499, excludedPartIds: [] },
  { id: 'ew2', name: 'Extended Warranty +2 Years', categoryIds: categories.map((c) => c.id), extraMonths: 24, price: 2499, excludedPartIds: [] },
  { id: 'ew3', name: 'Extended Warranty +3 Years (Premium)', categoryIds: ['c1', 'c7', 'c8'], extraMonths: 36, price: 4999, excludedPartIds: spareParts.filter((s) => s.name.startsWith('Glass Panel') || s.name.startsWith('Toughened Glass')).map((s) => s.id) },
]
export const amcContracts: AmcContract[] = []
export const ewContracts: EwContract[] = []
let amcSeq = 1
let ewSeq = 1
for (const a of assets) {
  const p = products.find((x) => x.id === a.productId)!
  const cust = customers.find((c) => c.id === a.customerId)!
  const stdEnd = addMonths(a.dop, p.warrantyMonths)
  if (chance(0.22)) {
    const plan = pick(ewPlans.filter((e) => e.categoryIds.includes(p.categoryId)))
    const ew: EwContract = {
      id: nid('ewc'),
      number: `EW${pad(ewSeq++, 6)}`,
      planId: plan.id,
      customerId: a.customerId,
      assetId: a.id,
      start: stdEnd,
      end: addMonths(stdEnd, plan.extraMonths),
      soldBy: pick(['Dealer', 'Call Center', 'Technician', 'Website']),
      amountPaid: plan.price,
    }
    ewContracts.push(ew)
    a.ewId = ew.id
  } else if (stdEnd < iso(NOW - 20 * DAY) && chance(0.35)) {
    const plans = amcPlans.filter((x) => x.categoryId === p.categoryId)
    if (!plans.length) continue
    const plan = pick(plans)
    const startT = Math.max(new Date(stdEnd).getTime(), NOW - ri(10, 600) * DAY)
    const start = iso(startT)
    const end = addMonths(start, plan.durationMonths)
    const sc = routeServiceCenter(cust.pincode, p.categoryId) ?? serviceCenters[0]
    const active = end > iso(NOW)
    let next = addMonths(start, plan.pmsEveryMonths)
    let gen = 0
    while (next < iso(NOW) && next < end) { gen++; next = addMonths(next, plan.pmsEveryMonths) }
    const c: AmcContract = {
      id: nid('amc'),
      number: `AMC${pad(amcSeq++, 6)}`,
      planId: plan.id,
      customerId: a.customerId,
      assetId: a.id,
      scId: sc.id,
      start,
      end,
      status: chance(0.03) ? 'Cancelled' : active ? 'Active' : 'Expired',
      amountPaid: plan.customerPrice,
      pmsGenerated: gen,
      nextPmsAt: active && next < end ? next : undefined,
    }
    amcContracts.push(c)
    a.amcId = c.id
  }
}

// ---------- tickets ----------
const byId = <T extends { id: string }>(arr: T[]) => Object.fromEntries(arr.map((x) => [x.id, x])) as Record<string, T>
export const warrantyCtx = (): WarrantyContext => ({
  products: byId(products),
  ewContracts: byId(ewContracts),
  ewPlans: byId(ewPlans),
  amcContracts: byId(amcContracts),
  amcPlans: byId(amcPlans),
})
const wctx = warrantyCtx()

export const SLA_HOURS: Record<CallType, number> = { Installation: 48, Complaint: 48, PMS: 96, Demo: 48, Inspection: 72 }
const SYMPTOMS: Record<CallType, string[]> = {
  Installation: ['New installation request', 'Re-installation after shifting', 'Demo + installation'],
  Complaint: ['Not working / dead', 'Noise / vibration', 'Low suction', 'Water leakage', 'Not heating', 'Error code on display', 'Bad taste / TDS high', 'Burner not igniting', 'Tripping MCB', 'Glass broken', 'Remote / touch not responding'],
  PMS: ['Scheduled preventive maintenance', 'AMC service visit'],
  Demo: ['Product demo requested'],
  Inspection: ['Dealer stock inspection', 'Transit damage inspection'],
}
const AGENTS = ['Neha (CC)', 'Rohit (CC)', 'Sameer (CC)', 'Pallavi (CC)', 'Kiran (CC)']
const SLOTS = ['09:00–12:00', '12:00–15:00', '15:00–18:00', '18:00–20:00']

export const tickets: Ticket[] = []
export const sparePOs: SparePO[] = []
export const claims: Claim[] = []
export const escalations: Escalation[] = []
const seqByDay: Record<string, number> = {}
let poSeq = 1
let escSeq = 1

export function ticketNumber(branchCode: string, at: Date) {
  const yymmdd = `${String(at.getFullYear()).slice(2)}${pad(at.getMonth() + 1, 2)}${pad(at.getDate(), 2)}`
  const k = branchCode + yymmdd
  seqByDay[k] = (seqByDay[k] ?? 1000) + ri(1, 3)
  return `${k}${seqByDay[k]}`
}

const OPEN_WEIGHTS: [TicketStatus, number][] = [
  ['Order Created', 18], ['Scheduled', 22], ['Repair In Progress', 14], ['Parts Not Available', 14], ['Customer Not Reachable', 6],
  ['Door Locked', 3], ['OTP Denied', 2], ['Estimate Not Approved', 4], ['Standby Provided', 2], ['Job Done', 8],
]
const RATE: Record<CallType, number> = { Installation: 450, Complaint: 550, PMS: 350, Demo: 250, Inspection: 300 }

const ticketsSorted: { createdT: number }[] = []
for (let i = 0; i < 960; i++) {
  // more recent tickets are more frequent
  const ageDays = Math.floor(Math.pow(rand(), 1.35) * 150)
  ticketsSorted.push({ createdT: NOW - ageDays * DAY - ri(0, 23) * 3_600_000 - ri(0, 59) * 60_000 })
}
ticketsSorted.sort((a, b) => a.createdT - b.createdT)

for (const { createdT } of ticketsSorted) {
  const callType = weighted<CallType>([['Complaint', 55], ['Installation', 28], ['PMS', 10], ['Demo', 4], ['Inspection', 3]])
  let cust: Customer
  let asset: Asset
  if (callType === 'Installation') {
    cust = pick(customers)
    const p = pick(products)
    asset = {
      id: nid('as'),
      customerId: cust.id,
      productId: p.id,
      serial: chance(0.4) ? `${p.code.slice(3, 7)}${ri(25, 26)}${pad(ri(1, 52), 2)}${ri(100000, 999999)}` : undefined,
      dop: iso(createdT - ri(0, 6) * DAY),
      dealer: pick(DEALERS),
      invoiceNo: chance(0.8) ? `INV/26/${ri(10000, 99999)}` : undefined,
    }
    assets.push(asset)
  } else if (callType === 'PMS') {
    const amcAssets = amcContracts.filter((c) => c.status !== 'Cancelled' && c.start < iso(createdT) && c.end > iso(createdT))
    const c = amcAssets.length ? pick(amcAssets) : undefined
    asset = c ? assets.find((a) => a.id === c.assetId)! : pick(assets.filter((a) => a.dop < iso(createdT)))
    cust = customers.find((x) => x.id === asset.customerId)!
  } else {
    asset = pick(assets.filter((a) => a.dop < iso(createdT - 7 * DAY)))
    cust = customers.find((x) => x.id === asset.customerId)!
  }
  const product = products.find((p) => p.id === asset.productId)!
  const sc = routeServiceCenter(cust.pincode, product.categoryId) ?? serviceCenters.find((s) => s.branchCode === cust.branchCode)!
  const techs = technicians.filter((t) => t.scId === sc.id && t.active)
  const created = new Date(createdT)
  const ageH = (NOW - createdT) / 3_600_000
  const source: Source = callType === 'PMS' ? (chance(0.8) ? 'Auto PMS' : 'Call Center') : weighted([['Call Center', 38], ['WhatsApp', 20], ['Voice Bot', 12], ['Website', 14], ['Dealer Portal', 16]])
  const warranty = productWarranty(asset, wctx, iso(createdT)).status

  // decide final status
  let finalStatus: TicketStatus
  if (ageH > 24 * 12) finalStatus = weighted([['Closed', 93], ['Cancelled', 6], ['Parts Not Available', 1]])
  else if (ageH > 24 * 2) finalStatus = weighted([['Closed', 78], ['Cancelled', 5], ['Parts Not Available', 9], ['Estimate Not Approved', 2], ['Job Done', 3], ['Repair In Progress', 3]])
  else if (ageH > 6) finalStatus = weighted([['Closed', 25], ['Cancelled', 2], ...OPEN_WEIGHTS])
  else finalStatus = weighted([['Order Created', 70], ['Scheduled', 30]])

  const needsParts = callType === 'Complaint' && (finalStatus === 'Parts Not Available' || (finalStatus === 'Closed' && chance(0.32)) || (['Repair In Progress', 'Job Done'].includes(finalStatus) && chance(0.3)))

  // build path
  let path: TicketStatus[] = ['Order Created']
  const mid: TicketStatus[] = []
  if (finalStatus === 'Cancelled') path.push('Cancelled')
  else if (finalStatus !== 'Order Created') {
    path.push('Scheduled')
    if (chance(0.12)) mid.push('Customer Not Reachable', 'Scheduled')
    if (finalStatus !== 'Scheduled') {
      path.push(...mid, 'Repair In Progress')
      if (needsParts) path.push('Parts Not Available', ...(finalStatus === 'Parts Not Available' ? [] : (['Repair In Progress'] as TicketStatus[])))
      if (['Customer Not Reachable', 'Door Locked', 'OTP Denied', 'Estimate Not Approved', 'Standby Provided'].includes(finalStatus)) path.push(finalStatus)
      if (finalStatus === 'Job Done') path.push('Job Done')
      if (finalStatus === 'Closed') path.push('Job Done', 'Closed')
    } else path.push(...mid)
  }
  path = path.filter((s, i) => i === 0 || s !== path[i - 1])

  const span = Math.max(Math.min(ageH, finalStatus === 'Closed' ? ri(8, needsParts ? 220 : 70) : ageH * 0.9), 0.5)
  const step = span / Math.max(path.length - 1, 1)
  const events: TicketEvent[] = []
  let t = createdT
  const tech = techs.length ? pick(techs) : undefined
  const agent = source === 'Call Center' ? pick(AGENTS) : source === 'Dealer Portal' ? 'Dealer Portal API' : source === 'Auto PMS' ? 'System (AMC scheduler)' : `${source} Bot`
  events.push({ id: nid('ev'), at: iso(t), by: agent, kind: 'status', text: `Ticket created via ${source}`, to: 'Order Created' })
  events.push({ id: nid('ev'), at: iso(t + 60_000), by: 'System', kind: 'assignment', text: `Auto-assigned to ${sc.name} (pincode ${cust.pincode} × ${categories.find((c) => c.id === product.categoryId)!.name})` })
  events.push({ id: nid('ev'), at: iso(t + 90_000), by: 'System', kind: 'notification', text: `SMS sent to customer: ticket registered` })
  let appointment: Ticket['appointment']
  let closedAt: string | undefined
  let closureCode: Ticket['closureCode']
  for (let k = 1; k < path.length; k++) {
    t += step * 3_600_000 * (0.6 + rand() * 0.8)
    if (t > NOW) t = NOW - ri(5, 60) * 60_000
    const from = path[k - 1]
    const to = path[k]
    const by = to === 'Closed' || to === 'Job Done' || to === 'Repair In Progress' ? tech?.name ?? sc.name : sc.name
    if (to === 'Scheduled') {
      const d = new Date(t + ri(2, 40) * 3_600_000)
      const otp = chance(0.78)
      appointment = { date: d.toISOString(), slot: pick(SLOTS), otpConfirmed: otp, confirmedAt: otp ? iso(t + ri(2, 30) * 60_000) : undefined, reschedules: appointment ? appointment.reschedules + 1 : 0 }
      events.push({ id: nid('ev'), at: iso(t), by, kind: 'appointment', text: `Appointment proposed for ${d.toDateString()} ${appointment.slot}${otp ? ' — confirmed by customer OTP' : ' — awaiting customer OTP'}` })
    }
    if (to === 'Repair In Progress' && appointment) appointment.dayOfVisitConfirmed = weighted([['Yes', 80], ['Reschedule', 8], ['No response', 12]])
    events.push({ id: nid('ev'), at: iso(t), by, kind: 'status', text: `Status changed to ${to}`, from, to })
    if (to === 'Customer Not Reachable') events.push({ id: nid('ev'), at: iso(t + 30_000), by: 'System', kind: 'notification', text: 'SMS + WhatsApp sent: "We tried to reach you, please call back the service center"' })
    if (to === 'Job Done') events.push({ id: nid('ev'), at: iso(t + 30_000), by: 'System', kind: 'notification', text: 'Happy / Unhappy closure codes sent to customer by SMS' })
    if (to === 'Closed') {
      closedAt = iso(t)
      closureCode = chance(0.9) ? 'Happy' : 'Unhappy'
      events.push({ id: nid('ev'), at: iso(t + 10_000), by: 'System', kind: 'system', text: `Closure code verified (${closureCode === 'Happy' ? 'customer satisfied' : 'unhappy code — escalated to HO'})` })
    }
    if (to === 'Cancelled') closedAt = iso(t)
  }
  const priority: Priority = weighted([['Normal', 70], ['High', 18], ['Low', 8], ['Critical', 4]])
  const tk: Ticket = {
    id: nid('tk'),
    number: ticketNumber(cust.branchCode, created),
    customerId: cust.id,
    assetId: asset.id,
    callType,
    source,
    status: path[path.length - 1],
    priority,
    symptom: pick(SYMPTOMS[callType]),
    description: callType === 'Complaint' ? `Customer reports: ${pick(SYMPTOMS.Complaint).toLowerCase()} since ${ri(1, 7)} day(s). ${pick(['Prefers morning visit.', 'Call before visiting.', 'Senior citizen at home.', 'Society requires gate pass.', ''])}` : pick(['Customer wants installation this week.', 'Product delivered, box unopened.', 'Requested evening slot.', '']),
    scId: sc.id,
    technicianId: path.length > 2 ? tech?.id : undefined,
    branchCode: cust.branchCode,
    warranty,
    createdAt: iso(createdT),
    slaDueAt: iso(createdT + SLA_HOURS[callType] * 3_600_000 * (priority === 'Critical' ? 0.5 : 1)),
    closedAt,
    appointment,
    closureCode,
    happyCode: String(ri(1000, 9999)),
    unhappyCode: String(ri(1000, 9999)),
    estimate: path.includes('Estimate Not Approved') || (warranty === 'Out of Warranty' && callType === 'Complaint') ? Math.round(ri(600, 6500) / 50) * 50 : undefined,
    standby: path.includes('Standby Provided') ? { product: `${product.name} (standby unit)`, serial: `STBY${ri(10000, 99999)}`, givenAt: iso(t) } : undefined,
    notes: chance(0.35) ? [{ id: nid('n'), at: iso(createdT + 3_600_000), by: agent, text: pick(['Customer requested a call 30 min before visit.', 'Product was purchased from a sub-dealer; invoice pending.', 'Customer is upset about delay — handle on priority.', 'Gate pass required, ask security for flat number.', 'Previous visit by another ASC, check history.']) }] : [],
    events,
    attachments: [],
    reminders: chance(0.08) && !closedAt ? [{ id: nid('r'), at: iso(NOW + ri(1, 72) * 3_600_000), text: 'Customer available only on Saturday — remind ASC', done: false }] : [],
    cancelReason: finalStatus === 'Cancelled' ? pick(['Duplicate ticket', 'Customer resolved issue', 'Wrong product selected', 'Customer not interested']) : undefined,
  }
  const att = (name: string, kind: Attachment['kind']) => tk.attachments.push({ id: nid('at'), name, kind, at: iso(createdT + ri(1, 48) * 3_600_000), by: sc.name, sizeKb: ri(80, 2400) })
  if (asset.invoiceNo) att(`invoice_${asset.invoiceNo.replace(/\//g, '-')}.pdf`, 'Invoice')
  if (path.includes('Door Locked')) att('door_locked_photo.jpg', 'Photo')
  if (needsParts) { att('defective_part.jpg', 'Photo'); att('warranty_card.jpg', 'Warranty Card'); att('escalation_form.pdf', 'Escalation Form') }
  if (closedAt && tk.status === 'Closed') att(`jobsheet_${tk.number}.pdf`, 'Job Sheet')
  tickets.push(tk)

  // spare PO
  if (needsParts) {
    const parts = partsForProduct(product.id)
    const lines = Array.from({ length: weighted([[1, 75], [2, 25]]) }, () => {
      const part = pick(parts)
      const covered = new Date(addMonths(asset.dop, part.warrantyMonths)) > created || warranty !== 'Out of Warranty'
      return { partId: part.id, qty: 1, warrantyStatus: covered ? ('In Warranty' as const) : ('Out of Warranty' as const), unitPrice: part.ascPrice }
    })
    let status: POStatus
    if (tk.status === 'Closed' || tk.status === 'Job Done') status = 'Consumed'
    else if (tk.status === 'Parts Not Available') status = weighted([['Pending L1', 30], ['Pending L2', 22], ['Approved', 18], ['Dispatched', 20], ['GRN Done', 6], ['Rejected', 4]])
    else status = 'GRN Done'
    const pnaEv = events.find((e) => e.to === 'Parts Not Available')
    const poAt = pnaEv ? new Date(pnaEv.at).getTime() + 600_000 : createdT
    const order: POStatus[] = ['Pending L1', 'Pending L2', 'Approved', 'Dispatched', 'GRN Done', 'Consumed']
    const reached = status === 'Rejected' ? 1 : order.indexOf(status)
    const po: SparePO = {
      id: nid('po'),
      number: `PO-${cust.branchCode}-${pad(poSeq++, 5)}`,
      ticketId: tk.id,
      scId: sc.id,
      lines,
      status,
      approvals: [],
      createdAt: iso(poAt),
    }
    const stepT = Math.max((Math.min(NOW, closedAt ? new Date(closedAt).getTime() : NOW) - poAt) / 6, 600_000)
    if (reached >= 1 || status === 'Rejected') po.approvals.push({ level: 'L1 Branch', by: `${pick(FIRST)} (${cust.branchCode} Branch)`, at: iso(poAt + stepT), decision: status === 'Rejected' ? 'Rejected' : 'Approved', remark: status === 'Rejected' ? 'Part not covered — raise chargeable estimate' : undefined })
    if (reached >= 2) po.approvals.push({ level: 'L2 Manager', by: pick(['Ritu Malhotra (Service Mgr)', 'Anand Rao (Service Mgr)']), at: iso(poAt + stepT * 2), decision: 'Approved' })
    if (reached >= 3) po.dispatch = { courier: pick(['Blue Dart', 'DTDC', 'Delhivery', 'Own vehicle']), docket: `${pick(['BD', 'DT', 'DL'])}${ri(10000000, 99999999)}`, at: iso(poAt + stepT * 3), sapInvoice: `SAP-${ri(9000000, 9999999)}` }
    if (reached >= 4) po.grnAt = iso(poAt + stepT * 4)
    if (reached >= 5) po.consumedAt = closedAt ?? iso(poAt + stepT * 5)
    sparePOs.push(po)
    events.push({ id: nid('ev'), at: po.createdAt, by: sc.name, kind: 'part', text: `Spare PO ${po.number} raised (${lines.length} line${lines.length > 1 ? 's' : ''})` })
    events.sort((a, b) => a.at.localeCompare(b.at))
  }

  // claims
  if (tk.status === 'Closed') {
    const freeInstall = callType === 'Installation' && !product.installChargeable
    const type: Claim['type'] | undefined =
      freeInstall ? 'Free Installation'
      : callType === 'PMS' && warranty === 'AMC' ? 'AMC PMS'
      : callType === 'Complaint' && warranty === 'In Warranty' ? 'Warranty Repair'
      : callType === 'Complaint' && warranty === 'Extended Warranty' ? 'EW Repair'
      : undefined
    if (type) {
      const d = new Date(closedAt!)
      const ageD = (NOW - d.getTime()) / DAY
      const status = ageD > 60 ? weighted<Claim['status']>([['Paid', 85], ['Rejected', 8], ['Billed', 7]]) : ageD > 25 ? weighted<Claim['status']>([['Billed', 50], ['Approved', 35], ['Rejected', 8], ['Paid', 7]]) : weighted<Claim['status']>([['Pending Audit', 65], ['Approved', 28], ['Rejected', 7]])
      claims.push({
        id: nid('cl'),
        ticketId: tk.id,
        scId: sc.id,
        type,
        amount: RATE[callType] + (needsParts ? 150 : 0) + (chance(0.2) ? 120 : 0),
        status,
        month: `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}`,
        auditor: status !== 'Pending Audit' ? pick(['Auditor – Meena', 'Auditor – Faisal']) : undefined,
        auditRemark: status === 'Rejected' ? pick(['Serial number mismatch', 'Job sheet signature missing', 'Duplicate claim for same asset', 'Photo evidence missing']) : undefined,
      })
    }
    if (closureCode === 'Unhappy') {
      const st = weighted<Escalation['status']>([['Resolved', 55], ['Action Taken', 15], ['Contacted', 15], ['Open', 15]])
      escalations.push({
        id: nid('es'),
        number: `ESC-${pad(escSeq++, 5)}`,
        ticketId: tk.id,
        customerId: cust.id,
        status: (NOW - new Date(closedAt!).getTime()) < 3 * DAY ? 'Open' : st,
        owner: pick(['HO – Kavita Desai', 'HO – Arvind Menon', 'HO – Shalini Gupta']),
        createdAt: closedAt!,
        reason: st !== 'Open' ? pick(['Technician was rude', 'Charged extra for visit', 'Issue recurred next day', 'Took too long to fix', 'Part replaced was used']) : undefined,
        action: st === 'Resolved' || st === 'Action Taken' ? pick(['Free revisit by senior technician', 'Visit charge refunded', 'ASC warned + technician retrained', 'Part replaced with new under goodwill']) : undefined,
        npsAfter: st === 'Resolved' ? ri(6, 10) : undefined,
      })
    }
  }
}
tickets.reverse() // newest first

// ---------- inventory ----------
export const inventory: InventoryItem[] = []
export const ledger: LedgerEntry[] = []
for (const sc of serviceCenters) {
  const pids = products.filter((p) => sc.categoryIds.includes(p.categoryId)).map((p) => p.id)
  const parts = spareParts.filter((s) => s.productIds.some((id) => pids.includes(id)))
  for (const part of parts) {
    if (!chance(0.7)) continue
    const qty = weighted([[0, 25], [1, 20], [2, 20], [3, 15], [5, 10], [8, 10]])
    inventory.push({ scId: sc.id, partId: part.id, qty, reserved: qty > 0 && chance(0.15) ? 1 : 0 })
    ledger.push({ id: nid('lg'), at: iso(NOW - 150 * DAY), scId: sc.id, partId: part.id, delta: qty + ri(0, 3), reason: 'Opening' })
  }
}
for (const po of sparePOs) {
  for (const l of po.lines) {
    if (po.grnAt) ledger.push({ id: nid('lg'), at: po.grnAt, scId: po.scId, partId: l.partId, delta: l.qty, reason: 'GRN', ref: po.number })
    if (po.consumedAt) ledger.push({ id: nid('lg'), at: po.consumedAt, scId: po.scId, partId: l.partId, delta: -l.qty, reason: 'Consumption', ref: tickets.find((t) => t.id === po.ticketId)?.number })
  }
}
ledger.sort((a, b) => b.at.localeCompare(a.at))

// ---------- masters / admin ----------
export const rateCards: RateCard[] = categories.flatMap((c) => [
  { id: nid('rc'), callType: 'Installation' as CallType, categoryId: c.id, warranty: 'In Warranty' as const, amount: 450 },
  { id: nid('rc'), callType: 'Complaint' as CallType, categoryId: c.id, warranty: 'In Warranty' as const, amount: 550 },
  { id: nid('rc'), callType: 'Complaint' as CallType, categoryId: c.id, warranty: 'Extended Warranty' as const, amount: 550 },
  { id: nid('rc'), callType: 'PMS' as CallType, categoryId: c.id, warranty: 'AMC' as const, amount: 350 },
])
export const slaRules: SlaRule[] = (['Installation', 'Complaint', 'PMS', 'Demo', 'Inspection'] as CallType[]).flatMap((ct) => [
  { id: nid('sla'), callType: ct, tier: 'Metro' as const, hours: SLA_HOURS[ct] },
  { id: nid('sla'), callType: ct, tier: 'Tier 2' as const, hours: SLA_HOURS[ct] + 24 },
  { id: nid('sla'), callType: ct, tier: 'Rural' as const, hours: SLA_HOURS[ct] + 48 },
])

export const roles: Role[] = [
  { name: 'Admin', description: 'Full configuration & master access', privileges: ['*'], reports: ['All'] },
  { name: 'Call Center', description: 'Register tickets, follow-ups, customer lookup', privileges: ['ticket.create', 'ticket.view', 'ticket.note', 'customer.create', 'customer.view', 'reminder.create'], reports: ['Ticket MIS', 'Pending Tickets', 'Channel Mix'] },
  { name: 'Service Center', description: 'Work assigned tickets, raise POs, GRN, claims', privileges: ['ticket.view:own-sc', 'ticket.update', 'appointment.schedule', 'po.create', 'po.grn', 'inventory.view:own', 'claim.view:own', 'amc.sell'], reports: ['Pending Tickets', 'TAT Report', 'Inventory', 'Claims Statement'] },
  { name: 'Technician', description: 'Mobile app — visit workflow & closure', privileges: ['ticket.view:assigned', 'ticket.update', 'part.consume', 'amc.sell'], reports: ['My Jobs'] },
  { name: 'Branch', description: 'L1 approvals & branch monitoring', privileges: ['ticket.view:branch', 'po.approve:l1', 'escalation.view'], reports: ['Ticket MIS', 'TAT Report', 'PO Ageing', 'ASC Scorecard'] },
  { name: 'Manager', description: 'L2 approvals, escalations, HO view', privileges: ['ticket.view', 'po.approve:l2', 'escalation.manage', 'report.all'], reports: ['All'] },
  { name: 'Warehouse', description: 'Dispatch approved POs, SAP Excel bridge', privileges: ['po.view:approved', 'po.dispatch', 'sap.export', 'sap.import'], reports: ['PO Ageing', 'Dispatch Register'] },
  { name: 'Claims', description: 'Generate ASC bills, payouts', privileges: ['claim.view', 'claim.bill', 'claim.pay'], reports: ['Claims Statement', 'Payout Register'] },
  { name: 'Auditor', description: 'Post-closure verification', privileges: ['ticket.view', 'claim.audit'], reports: ['Audit Register'] },
  { name: 'Dealer', description: 'Register tickets for own customers', privileges: ['ticket.create', 'ticket.view:own-dealer'], reports: ['My Tickets'] },
]
export const users: User[] = [
  { id: 'u1', name: 'Sriram Admin', email: 'admin@throughline.example', role: 'Admin', scope: 'All brands · All branches', active: true, lastLogin: iso(NOW - 600_000) },
  ...AGENTS.map((a, i) => ({ id: `ucc${i}`, name: a.replace(' (CC)', ' Kulkarni'), email: `${a.split(' ')[0].toLowerCase()}@cc.throughline.example`, role: 'Call Center' as const, scope: 'All branches', active: true, lastLogin: iso(NOW - ri(1, 48) * 3_600_000) })),
  ...branches.map((b, i) => ({ id: `ub${i}`, name: `${pick(FIRST)} ${pick(LAST)}`, email: `${b.code.toLowerCase()}.branch@throughline.example`, role: 'Branch' as const, scope: `${b.name} branch`, active: true, lastLogin: iso(NOW - ri(1, 72) * 3_600_000) })),
  { id: 'um1', name: 'Ritu Malhotra', email: 'ritu@throughline.example', role: 'Manager', scope: 'West + North', active: true, lastLogin: iso(NOW - 7_200_000) },
  { id: 'um2', name: 'Anand Rao', email: 'anand@throughline.example', role: 'Manager', scope: 'South', active: true, lastLogin: iso(NOW - 20_000_000) },
  { id: 'uw1', name: 'Bhiwandi Warehouse', email: 'wh.bhiwandi@throughline.example', role: 'Warehouse', scope: 'Central warehouse', active: true, lastLogin: iso(NOW - 4_000_000) },
  { id: 'ucl1', name: 'Kavita Desai', email: 'claims@throughline.example', role: 'Claims', scope: 'All ASCs', active: true, lastLogin: iso(NOW - 90_000_000) },
  { id: 'ua1', name: 'Meena Iyer', email: 'meena.audit@throughline.example', role: 'Auditor', scope: 'All ASCs', active: true, lastLogin: iso(NOW - 30_000_000) },
  { id: 'ua2', name: 'Faisal Khan', email: 'faisal.audit@throughline.example', role: 'Auditor', scope: 'All ASCs', active: true, lastLogin: iso(NOW - 50_000_000) },
  ...serviceCenters.slice(0, 8).map((s) => ({ id: `us${s.id}`, name: s.owner, email: s.email, role: 'Service Center' as const, scope: s.code, active: true, lastLogin: iso(NOW - ri(1, 30) * 3_600_000) })),
  ...technicians.slice(0, 8).map((t) => ({ id: `ut${t.id}`, name: t.name, email: `${t.name.split(' ')[0].toLowerCase()}.${t.id}@tech.throughline.example`, role: 'Technician' as const, scope: serviceCenters.find((s) => s.id === t.scId)!.code, active: t.active, lastLogin: iso(NOW - ri(1, 100) * 3_600_000) })),
  { id: 'ud1', name: 'Croma – Baner', email: 'baner@dealer.example', role: 'Dealer', scope: 'Dealer DL-PUN-014', active: true, lastLogin: iso(NOW - 200_000_000) },
  { id: 'ud2', name: 'Vijay Sales – Andheri', email: 'andheri@dealer.example', role: 'Dealer', scope: 'Dealer DL-MUM-031', active: false, lastLogin: iso(NOW - 900_000_000) },
]
export const importJobs: ImportJob[] = [
  { id: 'ij1', type: 'SAP PO status dump', file: 'sap_po_status_03Dec.xlsx', rows: 412, errors: 0, status: 'Completed', by: 'Bhiwandi Warehouse', at: iso(NOW - 20 * 3_600_000) },
  { id: 'ij2', type: 'AMC contracts (bulk)', file: 'amc_dealer_sales_nov.xlsx', rows: 186, errors: 7, status: 'Completed with errors', by: 'Sriram Admin', at: iso(NOW - 2 * DAY) },
  { id: 'ij3', type: 'Spare part master', file: 'bom_update_q4.xlsx', rows: 1290, errors: 0, status: 'Completed', by: 'Sriram Admin', at: iso(NOW - 5 * DAY) },
  { id: 'ij4', type: 'Pincode routing', file: 'pincode_asc_mapping_v7.xlsx', rows: 2380, errors: 31, status: 'Completed with errors', by: 'Sriram Admin', at: iso(NOW - 9 * DAY) },
  { id: 'ij5', type: 'Product master', file: 'new_models_dec.xlsx', rows: 24, errors: 24, status: 'Failed', by: 'Sriram Admin', at: iso(NOW - 10 * DAY) },
  { id: 'ij6', type: 'SAP PO export', file: 'po_export_for_sap_01Dec.xlsx', rows: 98, errors: 0, status: 'Completed', by: 'Bhiwandi Warehouse', at: iso(NOW - 3 * DAY) },
]
export const trainingVideos: TrainingVideo[] = [
  { id: 'tv1', title: 'Logging in & navigating Throughline', folder: 'Getting started', durationMin: 6, roles: ['Call Center', 'Service Center', 'Technician', 'Branch', 'Dealer'], views: 842, mandatory: true, uploadedAt: iso(NOW - 200 * DAY) },
  { id: 'tv2', title: 'Registering a ticket from the call center', folder: 'Call center', durationMin: 11, roles: ['Call Center'], views: 311, mandatory: true, uploadedAt: iso(NOW - 180 * DAY) },
  { id: 'tv3', title: 'Scheduling with OTP-confirmed appointments', folder: 'Service center', durationMin: 8, roles: ['Service Center', 'Technician'], views: 523, mandatory: true, uploadedAt: iso(NOW - 30 * DAY) },
  { id: 'tv4', title: 'Raising a spare PO & GRN', folder: 'Service center', durationMin: 14, roles: ['Service Center'], views: 402, mandatory: false, uploadedAt: iso(NOW - 150 * DAY) },
  { id: 'tv5', title: 'Technician app: closing a call with happy code', folder: 'Technician app', durationMin: 7, roles: ['Technician'], views: 1290, mandatory: true, uploadedAt: iso(NOW - 120 * DAY) },
  { id: 'tv6', title: 'Selling AMC & extended warranty', folder: 'Sales', durationMin: 9, roles: ['Service Center', 'Technician', 'Call Center'], views: 276, mandatory: false, uploadedAt: iso(NOW - 90 * DAY) },
  { id: 'tv7', title: 'L1/L2 spare approvals', folder: 'Branch & HO', durationMin: 5, roles: ['Branch', 'Manager'], views: 88, mandatory: false, uploadedAt: iso(NOW - 60 * DAY) },
  { id: 'tv8', title: 'Using the Excel uploader & SAP bridge', folder: 'Admin', durationMin: 12, roles: ['Admin', 'Warehouse'], views: 41, mandatory: false, uploadedAt: iso(NOW - 45 * DAY) },
]
export const templates: NotificationTemplate[] = [
  { id: 'nt1', event: 'Ticket created', channel: 'SMS', body: 'Dear {customer}, your service request {ticket} for {product} is registered. ASC: {asc_name} {asc_phone}. -Throughline', active: true },
  { id: 'nt2', event: 'Appointment OTP', channel: 'SMS', body: 'Your technician visit is proposed for {date} {slot}. Share OTP {otp} with the service center ONLY if you agree. -Throughline', active: true },
  { id: 'nt3', event: 'Day-of-visit confirmation', channel: 'WhatsApp', body: 'Hi {customer}, your visit for {ticket} is scheduled today ({slot}). Will you be available? [Yes] [Reschedule]', active: true },
  { id: 'nt4', event: 'Customer not reachable', channel: 'WhatsApp', body: 'We tried to reach you for {ticket}. Please call {asc_name} on {asc_phone}.', active: true },
  { id: 'nt5', event: 'Job done – closure codes', channel: 'SMS', body: 'Was your issue resolved? Share HAPPY code {happy} if satisfied, or UNHAPPY code {unhappy} if not. -Throughline', active: true },
  { id: 'nt6', event: 'Ticket closed', channel: 'WhatsApp', body: 'Your request {ticket} is closed. Rate us 0–10: {nps_link}', active: true },
  { id: 'nt7', event: 'AMC renewal reminder', channel: 'Email', body: 'Your AMC {contract} expires on {end}. Renew now and get 10% off.', active: false },
]
