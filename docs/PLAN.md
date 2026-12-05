# Ticket CRM: Field Service Management (FSM) Platform Plan

> Source: discovery call with a consumer appliance company (four brands, India) that is evaluating
> a replacement for its current FSM/CRM vendor. Their reason for switching is that the vendor is
> slow to deliver changes. Volume is about **50,000 tickets/month**, and the benchmark price is
> **₹2–3 per ticket**.

---

## 1. Goals and principles

| Goal | What it means for the design |
|---|---|
| **Configurable, not custom-coded** | The client's main pain is how long changes take. Statuses, call types, roles, reports, SLAs, notification templates and masters must all be configurable by an admin with no deployment. |
| **Multi-tenant product** | Other clients will need the same 80% core. Every table is tenant-scoped, and features are switched on or off per tenant ("we keep 80% deactivated"). |
| **Master-driven logic** | Warranty, service center routing, spare eligibility, AMC coverage and claims are computed from masters (product, BOM, pincode, contract), not entered by hand. |
| **Fraud-resistant workflow** | OTP-based appointments, happy/unhappy closure codes, photo evidence, GPS/time stamps and audit history on every change. |
| **No live ERP integration** | SAP is reached only through **Excel export/import bridges** with strict validation. |
| **Scale** | About 600k tickets/year and a 5-year customer history online (about 3M tickets and growing). Indexed search by mobile number, ticket number and serial number in under 300 ms. |

---

## 2. Actors and roles

| Role | Primary channel | Key capabilities |
|---|---|---|
| Customer | Website bot, WhatsApp bot, voice bot, SMS | Register a request (OTP-verified), check status, confirm appointment OTP, give happy/unhappy code |
| Call center agent | Web console | Search customer, register ticket, add product, follow-ups, reminders |
| Dealer | Dealer portal / API | Register tickets for their customers (installations, complaints) |
| Service center (ASC) admin | Web portal | Ticket queue, schedule appointments, assign technicians, raise spare POs, GRN, inventory, claims |
| Technician (own / third-party) | Mobile app (offline-capable) | Visit workflow, serial capture, photos, part consumption, OTP/happy code, signature |
| Branch user | Web | Approval level 1 for spare POs, branch monitoring |
| Manager / HO | Web | Approval level 2, escalations, unhappy-code handling, NPS |
| Warehouse | Web | Approved PO queue, dispatch with docket details, SAP Excel export/import |
| Claims team | Web | Review ASC claims, generate payouts |
| Auditor | Web | Post-closure verification (photos, OTP, serial) that feeds claims |
| Tenant admin | Web | Masters, users, roles/privileges, configuration, uploaders, training drive |

**RBAC model:** Role → Privileges (module/action) + **Data scopes** (brand, branch, pincode set, ASC, ticket types) + **Report entitlements**. Users inherit the role's privileges and can be given per-user overrides.

---

## 3. Functional modules

### 3.1 Masters (foundation, built first)

| Master | Key fields |
|---|---|
| Brand → Category → Sub-category → Product (FG code / model) | name, color, attributes, **standard warranty (days)**, installation chargeable? (Y/N), active |
| BOM / spare parts | part code, description, applicable models (many-to-many), **part warranty (days, independent of the product)**, MRP, ASC price, returnable/defective-return flag |
| Pincode | pincode, city, state, branch |
| Service center (ASC) | code, branch, contacts, GST, bank details, type (own/franchise) |
| **Routing matrix** | (pincode × product category [× brand]) → ASC, with priority/fallback |
| Branch | code (e.g. `PUN`), region, used in the ticket number |
| Call types | Installation, Complaint/Repair, PMS, Demo, Inspection… (configurable) |
| Status & sub-status | configurable state machine (see 3.4) |
| Symptoms / defect / repair codes | per category |
| AMC contract master | see 3.7 |
| Extended warranty plans | see 3.8 |
| Claim rate card | (call type × category × warranty status × distance slab) → payout amount |
| SLA rules | (call type × category × city tier) → TAT hours, escalation matrix |
| Notification templates | SMS/WhatsApp/email per event, DLT template IDs |
| Customers & assets | customer (mobile primary, alternate numbers, addresses with pincode), installed products (model, serial, DOP, invoice, dealer) |

All masters can be maintained **two ways**: web CRUD screens and an **Excel uploader** (see 3.12).

### 3.2 Omnichannel ticket intake

- **Channels:** call center console, voice bot (IVR vendor), website chatbot, WhatsApp bot (vendor), dealer portal, partner API. Every ticket records `source`.
- **Public Intake API** (versioned, API-key + HMAC per partner):
  - `POST /otp/send`, `POST /otp/verify` to verify the customer's mobile number
  - `GET /customers/{mobile}/assets` returns the customer's products
  - `POST /tickets` creates a ticket, with a **duplicate check** (same customer + asset + call type that is still open, which returns the existing ticket)
  - `POST /tickets/{id}/follow-up` creates a reminder/follow-up when the customer chases an existing ticket
  - `GET /tickets/{id}/status`
- **Call center flow:** search by mobile → pick or create customer → pick an existing asset or add a product (brand → category → product cascade) → serial (optional at this stage) + date of purchase → **warranty auto-computed** → call type → symptoms → **ASC auto-assigned** (pincode × category) → submit.
- **Ticket number:** `{BRANCH}{YYMMDD}{SEQ}`, e.g. `PUN1808261925`. The sequence is per branch per day and generated atomically.

### 3.3 Warranty engine (central service)

Inputs: asset (model, DOP), product warranty, part warranty, any extended warranty or AMC contracts. Outputs, evaluated **on a given date**:

- **Product status:** `IN_WARRANTY` | `EXTENDED_WARRANTY` | `AMC` | `OUT_OF_WARRANTY`
- **Per-part status:** a part is covered if `DOP + part_warranty ≥ date`, OR an EW/AMC covers it. Example: the product is out of warranty, but the glass (10 years) is still covered. A part with a 0-day warranty is always out of warranty.
- Charge rules: visit charge, labour and parts are each chargeable or free, which feeds the estimate and claims.
- Recomputed whenever DOP or serial changes, for example when the technician corrects the serial at the visit.

### 3.4 Ticket lifecycle (configurable state machine)

```
Order Created ──► Scheduled ──► Repair In Progress ──┬─► Job Done ──► Closed (happy/unhappy code)
      │               │               │              └─► Parts Not Available ──► (spare flow) ──► Repair In Progress
      │               │               ├─► Customer Not Reachable   (auto SMS/WhatsApp with ASC number)
      │               │               ├─► Door Locked              (photo mandatory)
      │               │               ├─► OTP Denied
      │               │               ├─► Estimate Not Approved    (reason, amount, remarks)
      │               │               └─► Standby Provided         (standby product details + photos)
      └───────────────┴──► Cancelled (reason)
```

- Each transition defines: **allowed roles**, **mandatory fields** (e.g. serial at Job Done, defective part image), **mandatory attachments**, **side-effects** (notifications, SLA pause/resume, auto-PO check).
- **No reopen.** A closed ticket stays closed, and unhappy codes go to a separate escalation flow (3.10).
- **Ticket workspace:** customer info, asset and warranty, SLA timer (on track / at risk / breached), attachments, **shared notes**, customer's ticket history (5 years), full **audit timeline** (who, what, when, before/after), events and reminders (e.g. "customer available Saturday", which notifies the ASC), job sheet PDF.
- **Job sheet:** generated PDF with auto-filled ticket, customer and asset data. The signed copy is uploaded, or a digital signature is captured in the app.

### 3.5 Appointments (new requirement and a key differentiator)

1. **OTP-confirmed appointment:** the ASC proposes a date/slot, the customer receives an SMS/WhatsApp with the date and an OTP, and the appointment is only `Confirmed` once the OTP is entered (by the ASC on a call, or by the customer through a WhatsApp reply/link). This stops ASCs falsifying appointment dates to protect their TAT.
2. **Day-of-visit confirmation:** when a visit is due today (or the status moves to Repair In Progress), the customer is sent "Your visit is today — are you available? Yes / Reschedule" by WhatsApp with buttons. The response is logged on the ticket.
3. Reschedules keep the full history. SLA rules can pause only on customer-requested reschedules that were OTP-confirmed.

### 3.6 Spare parts and inventory

```
Job needs part ──► pick from BOM parts for this model ──► check ASC in-hand stock
     ├─ in stock ──► reserve ──► consume at closure
     └─ no stock ──► create Spare PO ──► L1 approval (Branch) ──► L2 approval (Manager/HO)
                         ──► Warehouse dispatch (docket, courier, qty) ──► ASC GRN ──► stock in
                         ──► consume at customer site ──► close ticket
                         ──► defective part return (optional, per part flag)
```

- **Mandatory evidence for a PO:** invoice, warranty card, defective product image, escalation form (configurable per category).
- PO lines carry the **part warranty status**, so in-warranty parts are free and out-of-warranty parts are chargeable to the customer.
- **Inventory ledger** for each ASC × part, with movements: GRN, reserve, consume, return, adjustment, transfer. Stock is never edited directly; it is always the sum of ledger entries.
- Approval rules are configurable (levels, amount thresholds, auto-approve under X).
- **SAP bridge:** approved POs are exported to an Excel file in SAP's upload format. The warehouse imports a SAP status dump (dispatch, invoice, docket numbers) that updates the POs, with row-level validation and an error report.

### 3.7 AMC (annual maintenance contracts)

- **Contract master:** name, applicable product categories/models, duration (1/2/3 years), **customer price (MRP)**, **ASC price**, AMC slab code (internal ID), covered spare parts, special services, **PMS frequency** (every 3/4/6/12 months, or a count of visits per term), visit charge waived Y/N.
- **Sale:** an ASC, call center or technician sells an AMC against a customer's asset. Only contracts that match the asset's category are offered. The sale records payment, invoice, start date (and validates that the warranty overlap is allowed).
- **Auto PMS generation:** a scheduled job creates PMS tickets according to frequency (e.g. +6 months, +12 months), routed like any other ticket.
- Coverage feeds the warranty engine: parts listed in the contract count as covered.
- Renewal reminders go out N days before expiry.
- Bulk contract creation is available through the Excel uploader.

### 3.8 Extended warranty (EW)

- EW plan master: applicable categories, extension length, price.
- The EW starts when the standard warranty ends. During the EW the **comprehensive (product-level)** status becomes `EXTENDED_WARRANTY`: no visit or labour charges, and parts are covered.
- **Part-level warranties are not shortened.** A part's coverage is `max(part warranty, EW end)`. A plan can optionally exclude specific parts (the "1–2 parts may be reduced" case).

### 3.9 Claims (ASC reimbursement)

- **Claimable events:** a closed ticket where the company bears the cost, such as a free installation (e.g. water purifier, but not a chimney, whose installation the customer pays for), an in-warranty repair, a PMS under an AMC or EW, or travel/distance slabs.
- Flow: ticket closed → **audit** (auditor checks photos, OTP, serial, happy code; can sample) → approved → **claim line auto-created** from the rate card → monthly **ASC bill/statement** generated → ASC accepts → finance export (Excel) → mark paid.
- Rejections carry a reason and a single resubmission. Debit notes cover penalties (SLA breach, unhappy code).

### 3.10 Closure, feedback and escalation

- When the ticket moves to Job Done, an SMS/WhatsApp with two codes (**happy** / **unhappy**) is sent to the customer. The technician must enter one of them to close, without knowing which code it is.
- **Unhappy code:** the ticket closes (the job is done) but is tagged. An **escalation case** is created for the HO team (call customer → root cause → corrective action → NPS re-check). This is a separate entity, not a reopen.
- Feedback/NPS survey via WhatsApp/SMS, plus a feedback report.

### 3.11 Notifications

- Event-driven (ticket created, scheduled, appointment OTP, not reachable, job done, closed, cancelled, PO approved, …).
- Channels: SMS (DLT-compliant templates), **WhatsApp Business API** (template + interactive buttons), email, in-app/push for ASC and technicians.
- Provider adapters (swap vendors without code changes). Delivery logs are stored per ticket.
- **Bulk send** to a filtered ticket list, or uploaded through Excel (this replaces the client's current external dashboard).

### 3.12 Excel import/export framework (cross-cutting)

- A generic uploader for every master, plus bulk AMC, bulk tickets, SAP status dump and stock adjustments.
- Downloadable **template** per upload type. **Dry-run validation** with a row-level error file. All-or-nothing or partial commit (configurable). Upload history with who/when/file.
- Large files (100k rows) are processed asynchronously with progress.

### 3.13 Reports and dashboards

- **Configurable report builder:** pick entity, fields, filters, grouping. Saved reports are assigned to roles. Scheduled email delivery.
- Standard reports: ticket MIS, TAT/SLA ageing, pending by status/ASC, spare PO ageing, inventory, AMC sales/renewals, claims, feedback/NPS, unhappy codes, technician productivity, channel mix.
- Role-based dashboards (call center, ASC, branch, HO) with configurable widgets.
- Heavy reports run on a **read replica** or analytics store and do not touch the OLTP database.

### 3.14 Technician mobile app

- Today's jobs, navigation, and a status workflow mirroring 3.4 with the same mandatory-field rules (driven by server config).
- **Offline-first:** jobs and BOM are cached, actions are queued and synced later.
- Serial scan (barcode/QR), photo capture with GPS and timestamp watermark, customer signature, part consumption from van/ASC stock, OTP/happy code entry, estimate generation, AMC/EW sale.
- Android first (most ASC technicians), with iOS from the same codebase.

### 3.15 Training drive (small LMS)

- Folder-based video/document library with role-based visibility, a view tracker and a "mandatory for new users" flag. Storage is object storage behind a CDN.

### 3.16 Admin and configuration

- Users, roles, privileges, data scopes, report entitlements.
- Feature flags per tenant (enable/disable modules).
- Status machine editor, SLA rules, notification templates, approval rules, numbering format.
- A full audit log of configuration changes.

---

## 4. Architecture

### 4.1 Recommended stack

| Layer | Choice | Why |
|---|---|---|
| Language | **TypeScript** end-to-end | One language across API, web and mobile; shared types/validators |
| API | **NestJS** (modular monolith) | Clear module boundaries (one per §3 module) without microservice overhead at 50k tickets/month |
| DB | **PostgreSQL 16** | Relational integrity for masters/ledger, JSONB for configurable fields, partitioning by month for tickets/audit |
| ORM / migrations | Prisma or Drizzle | Typed queries, migrations |
| Jobs / queues | **BullMQ + Redis** | SLA timers, PMS generation, notifications, Excel processing, report exports |
| Search | Postgres trigram indexes at first; OpenSearch later if needed | Mobile / serial / ticket number lookup |
| Web | **Next.js (React)** + TanStack Query + a component library (shadcn/ui) | Admin, call center, ASC, warehouse and dealer portals in one app, gated by role |
| Mobile | **React Native (Expo)** + SQLite/WatermelonDB for offline | Technician app |
| Files | S3-compatible object storage + CDN, signed URLs | Photos, invoices, job sheets, training videos |
| PDF | Server-side HTML→PDF (Playwright/Chromium) | Job sheets, bills |
| Excel | ExcelJS (streaming) | Uploaders and exports |
| Auth | Password + OTP login, JWT access/refresh tokens, API keys + HMAC for partners | |
| Hosting | AWS **ap-south-1** (Mumbai): ECS/EKS, RDS Postgres, ElastiCache, S3 | Data residency (DPDP Act 2023), low latency |
| Observability | OpenTelemetry, Sentry, structured logs, uptime checks | |

### 4.2 Logical architecture

```
 Channels                       Core platform (NestJS modular monolith)                 Infra
┌──────────────┐   Public API  ┌──────────────────────────────────────────────┐    ┌───────────┐
│ Voice bot    │──────────────►│ Intake │ Tickets │ Appointments │ Warranty   │◄──►│ Postgres  │
│ Web chatbot  │──────────────►│ Spares/PO │ Inventory │ AMC │ EW │ Claims     │    │ (+replica)│
│ WhatsApp bot │──────────────►│ Feedback │ Notifications │ Import/Export     │◄──►│ Redis /   │
│ Dealer portal│──────────────►│ Masters │ RBAC │ Config │ Reports │ Audit    │    │ BullMQ    │
└──────────────┘               └──────────────────────────────────────────────┘◄──►│ S3 + CDN  │
 Web app (Next.js) ───────────────────▲          ▲ Mobile app (RN, offline) ─────────└───────────┘
                                      │          │
                       SMS / WhatsApp BSP / Email adapters      SAP ◄── Excel files ──► Warehouse
```

### 4.3 Core data model (abridged)

```
tenant
brand ─< category ─< product(model, fg_code, warranty_days, install_chargeable)
spare_part(part_code, warranty_days, mrp, asc_price) >─< product   [bom]
pincode(branch_id) ; branch ; service_center(branch_id)
routing_rule(pincode, category_id, brand_id?, service_center_id, priority)
customer(mobile, alt_mobiles[]) ─< address(pincode) ─< asset(product_id, serial, dop, invoice_file, dealer_id)
asset ─< coverage(type: STD|EW|AMC, start, end, contract_id, covered_parts[])
amc_contract_master ; ew_plan_master ; amc_sale ; ew_sale
ticket(number, tenant, source, call_type, asset_id, address_id, sc_id, technician_id,
       status, sub_status, warranty_snapshot jsonb, sla_due_at, closure_code_type, custom jsonb)
ticket_event(ticket_id, actor, from_status, to_status, payload jsonb, at)   -- partitioned, audit
ticket_note ; ticket_attachment ; reminder ; appointment(slot, otp_hash, confirmed_at, history)
spare_po ─< spare_po_line(part_id, qty, warranty_status) ; po_approval(level, actor, decision)
dispatch(po_id, docket, courier) ; grn(dispatch_id)
inventory_ledger(sc_id, part_id, qty_delta, reason, ref_type, ref_id)
claim_line(ticket_id, rate_card_id, amount, status) ; asc_bill ─< claim_line
audit_review(ticket_id, auditor, result)
escalation_case(ticket_id, type: UNHAPPY, ...)
notification_log ; import_job(type, file, status, error_file)
user ─< user_role >─ role ─< role_privilege ; data_scope(user_id, kind, values[])
config_* (status_machine, sla_rule, template, approval_rule, feature_flag)
```

### 4.4 Non-functional requirements

- **Performance:** p95 under 300 ms on ticket search and create. The ticket list for a 2,000-ticket ASC queue loads in under 1 s.
- **Availability:** 99.9%. Daily backups plus PITR. Disaster recovery to a secondary region (RPO 15 min, RTO 4 h).
- **Security:** OWASP ASVS L2, encryption at rest and in transit, PII masking of the mobile number for roles without the privilege, rate-limited OTPs, signed partner webhooks, audit of every data export.
- **Compliance:** DPDP Act 2023 (consent and purpose logging), TRAI DLT for SMS templates, WhatsApp opt-in.
- **Multi-tenancy:** shared DB with `tenant_id` on every row, enforced with Postgres Row-Level Security.

---

## 5. Delivery roadmap

Assumed team: 1 PM/BA, 1 tech lead, 3 backend, 2 web frontend, 1–2 mobile, 1 QA, 0.5 DevOps.

| Phase | Weeks | Scope | Exit criteria |
|---|---|---|---|
| **0. Discovery and design** | 1–3 | Detailed requirement sessions (the client expects "hundreds of things" to discuss on AMC alone), status/sub-status catalogue, report list, SAP Excel formats, sample masters, UI wireframes, data migration analysis of the current system | Signed-off SRS + clickable prototype |
| **1. Foundation** | 4–7 | Repo/CI/CD, environments, auth, tenants, RBAC + data scopes, audit log, file storage, Excel import framework, **all masters** (CRUD + uploaders), routing matrix | Admin can load the full product/BOM/pincode/ASC masters by Excel |
| **2. Core ticketing** | 8–12 | Call center console, customer/asset, warranty engine, ticket creation + numbering + auto-assignment, configurable state machine, ticket workspace (notes, history, attachments, reminders), SLA timers, job sheet PDF, SMS notifications | End-to-end no-parts ticket from call center to closure on web |
| **3. Omnichannel and mobile** | 11–16 | Public intake API (OTP, duplicate check, follow-up), dealer portal, WhatsApp/chatbot/voice bot vendor integration, **technician app** (offline), happy/unhappy closure, **OTP appointment + day-of-visit confirmation** | Tickets from all 5 channels; technicians close in the app |
| **4. Spares and inventory** | 15–19 | BOM-based part selection, stock check, PO + 2-level approvals, warehouse dispatch, GRN, consumption, inventory ledger, defective returns, **SAP Excel bridge** | Full spare-part ticket cycle with stock reconciled |
| **5. AMC, EW and claims** | 19–24 | AMC master, sale and auto-PMS; EW plans and sale; coverage in the warranty engine; audit; claims rate card, auto claim lines, ASC bills; unhappy-code escalation + NPS | Monthly claim bill for a pilot ASC matches the manual calculation |
| **6. Reports, dashboards and polish** | 22–26 | Report builder, standard reports, role dashboards, bulk WhatsApp/SMS, training drive, performance tuning, security testing (VAPT) | Report parity checklist with the current system is signed off |
| **7. Migration and go-live** | 26–30 | Migrate 5-year ticket history, customers, assets, AMC/EW contracts, open tickets and ASC stock; UAT; pilot with 1 branch (e.g. Pune); parallel run; phased rollout to all branches; hypercare | All branches live; old system read-only |

**Total: about 7 months to full rollout.** An MVP pilot (Phases 1–3 + basic spares) is possible in **about 4 months**.

---

## 6. Data migration

1. Get full exports from the current vendor (customers, assets, tickets + history, masters, contracts, stock, open POs). Check the contractual data-exit terms early.
2. Build a mapping spec covering statuses, call types and IDs, and keep the legacy ticket numbers as an alternate key.
3. Run idempotent ETL scripts with reconciliation reports (counts, sums, sample checks) and do at least 2 rehearsals.
4. Cut over: freeze → migrate the delta of open tickets → reconcile ASC stock → go live.

---

## 7. Commercial and operational notes

- Benchmark: ₹2–3 per ticket × 50k/month ≈ **₹1–1.5 lakh/month** of revenue at the client's current price point. Infrastructure plus SMS/WhatsApp costs must fit within that (pass through messaging costs separately).
- The differentiator to sell is **change velocity**: the configuration-first design (state machine, forms, reports, roles) plus a committed SLA for change requests.
- Support: L1 (tenant admin), L2 (vendor support desk), with defined TAT per severity.

---

## 8. Open questions for the next client session

1. Full list of call types, statuses and sub-statuses, with the mandatory fields for each transition.
2. SLA definitions per call type, city tier and category, and the escalation matrix.
3. Exact SAP upload/download Excel formats, and how often they run.
4. Approval levels: who exactly approves at L1/L2 for spares, and are there amount thresholds?
5. AMC details: payment collection (online link? ASC collects?), revenue share, renewals, transfer on resale, cancellation/refund.
6. Claims: rate card structure, audit sampling %, billing cycle, GST invoicing by ASC.
7. Are standby products tracked as inventory?
8. Is defective part return required for all in-warranty parts?
9. Which reports and dashboards are used today (to agree a parity list)?
10. WhatsApp BSP, SMS vendor and bot vendors: are they kept as they are, and what are their API docs?
11. Number of users per role, number of ASCs and technicians (for licensing and load).
12. Dealer portal scope: registration only, or also status and stock?
13. Data exit terms with the current vendor, and the history depth to migrate.
14. Languages needed for the technician app and customer messages (Hindi and regional languages?).

---

## 9. Immediate next steps (in this repo)

1. Confirm the stack (§4.1) and scaffold the monorepo: `apps/api`, `apps/web`, `apps/mobile`, `packages/shared` (types, validators, warranty engine).
2. Write the Postgres schema for the masters and the ticket core (§4.3), with seed data for one brand.
3. Build the warranty engine as a pure, heavily unit-tested package (it is used by tickets, spares, AMC, EW and claims).
4. Build the Excel import framework and the master uploaders.
5. Clickable prototype of the call center → ticket workspace flow for the next client demo.
