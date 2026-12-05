<img src="assets/icon.svg" width="64" height="64" alt="">

# TktCRM

Created in [T3 Code](https://t3.codes).

## Throughline — Field Service CRM (demo)

A clickable demo of the FSM / service CRM described in [`docs/PLAN.md`](docs/PLAN.md): a marketing landing page plus a full CRM running on realistic dummy data.

```bash
cd web
npm install
npm run dev        # http://localhost:5173  (landing)  →  /app  (CRM)
npm run build      # typecheck + production build
```

**What's inside (`web/`)**

- **Landing page** (`/`): hero, omnichannel intake, workflow, modules, why-switch, pricing, FAQ.
- **CRM** (`/app`): dashboard, tickets (filters, bulk WhatsApp, CSV export), ticket workspace (status machine, OTP appointments, spare POs, notes, attachments, reminders, part-level warranty, job sheet), call-center registration wizard with auto-routing and a duplicate check, customers, appointments board, WhatsApp/web/IVR channel simulator, spare PO approvals (L1 → L2 → dispatch → GRN), ASC inventory with ledger, AMC (with PMS scheduler), extended warranty, claims (audit → bill → pay), unhappy-code escalations, reports, service centers, masters, Excel & SAP bridge, users & roles, training drive.
- **Role switcher** (bottom of the sidebar) shows what each role sees: Admin, Call Center, Service Center, Technician, Branch, Manager, Warehouse, Claims, Auditor, Dealer.
- **Dummy data** is generated with a fixed seed (`web/src/data/seed.ts`): 4 brands, 36 products, 55 spare parts, 6 branches, 18 service centers, 420 customers, 960 tickets, POs, AMC/EW contracts, claims and escalations. Your changes are saved in localStorage. Use **Reset demo data** in the sidebar to start over.

There is no backend yet. State lives in a Zustand store (`web/src/store/store.ts`) that mirrors the API and the business rules from the plan.
