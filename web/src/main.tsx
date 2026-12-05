import SignIn from './pages/SignIn'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import './index.css'
import Landing from './pages/Landing'
import AppLayout from './components/AppLayout'
import Dashboard from './pages/app/Dashboard'
import Tickets from './pages/app/Tickets'
import TicketDetail from './pages/app/TicketDetail'
import NewTicket from './pages/app/NewTicket'
import { Customers, CustomerDetail } from './pages/app/Customers'
import { Spares, Inventory } from './pages/app/Spares'
import { Amc, ExtendedWarranty } from './pages/app/Contracts'
import { Claims, Escalations } from './pages/app/Claims'
import { ServiceCenters, Masters, Imports, Users, Training } from './pages/app/Admin'
import { Appointments, Reports } from './pages/app/Ops'
import { ChannelSimulator } from './pages/app/Channels'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/signin" element={<SignIn />} />
        <Route path="/app" element={<AppLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="tickets" element={<Tickets />} />
          <Route path="tickets/new" element={<NewTicket />} />
          <Route path="tickets/:id" element={<TicketDetail />} />
          <Route path="customers" element={<Customers />} />
          <Route path="customers/:id" element={<CustomerDetail />} />
          <Route path="appointments" element={<Appointments />} />
          <Route path="channels" element={<ChannelSimulator />} />
          <Route path="spares" element={<Spares />} />
          <Route path="inventory" element={<Inventory />} />
          <Route path="amc" element={<Amc />} />
          <Route path="warranty" element={<ExtendedWarranty />} />
          <Route path="claims" element={<Claims />} />
          <Route path="escalations" element={<Escalations />} />
          <Route path="reports" element={<Reports />} />
          <Route path="service-centers" element={<ServiceCenters />} />
          <Route path="masters" element={<Masters />} />
          <Route path="imports" element={<Imports />} />
          <Route path="users" element={<Users />} />
          <Route path="training" element={<Training />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
