import {
  Bell,
  CalendarPlus,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
} from 'lucide-react';
import { useState } from 'react';
import { AppShell, type NavItem } from '../components/AppShell';
import { EmptyState } from '../components/EmptyState';
import {
  formatCurrency,
  formatShortDate,
  MODALITY_LABELS,
  PAYMENT_LABELS,
  STATUS_LABELS,
  todayISO,
} from '../components/labels';
import { usePetDoctor } from '../store/PetDoctorContext';
import type { Modality, PaymentMethod } from '../types';

interface ReceptionDashboardProps {
  onLogout: () => void;
}

const HOURS = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '13:00', '14:00', '15:30', '16:00', '17:00', '18:00'];

export function ReceptionDashboard({ onLogout }: ReceptionDashboardProps) {
  const {
    state,
    createAppointment,
    updateAppointmentStatus,
    registerCounterPayment,
    sendAppointmentReminder,
  } = usePetDoctor();

  const [activeTab, setActiveTab] = useState('calendar');
  const [filterDate, setFilterDate] = useState(todayISO());
  const [filterVetId, setFilterVetId] = useState('all');

  // Manual appointment form
  const [vetId, setVetId] = useState(state.vets[0]?.id || '');
  const [ownerName, setOwnerName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [petName, setPetName] = useState('');
  const [serviceName, setServiceName] = useState('Consulta general');
  const [price, setPrice] = useState('650');
  const [date, setDate] = useState(todayISO());
  const [time, setTime] = useState('12:00');
  const [modality, setModality] = useState<Modality>('clinic');
  const [source, setSource] = useState<'phone' | 'whatsapp' | 'walk_in'>('whatsapp');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  // Counter payment selection map
  const [payMethodMap, setPayMethodMap] = useState<Record<string, PaymentMethod>>({});

  const visibleAppointments = state.appointments
    .filter((a) => (filterVetId === 'all' ? true : a.vetId === filterVetId))
    .filter((a) => (!filterDate ? true : a.date === filterDate))
    .sort((a, b) => a.time.localeCompare(b.time));

  const waitingCount = state.appointments.filter((a) => a.status === 'checked_in').length;
  const pendingCheckIn = state.appointments.filter(
    (a) => a.status === 'confirmed' || a.status === 'pending' || a.status === 'checked_in'
  );

  const navItems: NavItem[] = [
    { id: 'calendar', label: 'Agenda centralizada', shortLabel: 'Agenda', icon: CalendarRange },
    { id: 'manual', label: 'Cita manual', shortLabel: 'Nueva cita', icon: CalendarPlus },
    {
      id: 'checkin',
      label: 'Check-in y cobros',
      shortLabel: 'Recepción',
      icon: ClipboardCheck,
      badge: waitingCount,
    },
  ];

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const vet = state.vets.find((v) => v.id === (vetId || state.vets[0]?.id));
    if (!vet) {
      setFormError('No hay médicos veterinarios registrados todavía.');
      return;
    }
    const res = createAppointment({
      vetId: vet.id,
      vetName: vet.name,
      clinicId: vet.clinicId,
      clinicName: vet.clinicName,
      petId: `pet-manual-${Date.now()}`,
      petName: petName.trim(),
      ownerId: `owner-manual-${Date.now()}`,
      ownerName: ownerName.trim(),
      ownerPhone: ownerPhone.trim(),
      serviceName: serviceName.trim() || 'Consulta general',
      price: Math.max(0, Number(price) || 650),
      date,
      time,
      durationMin: 30,
      modality,
      status: 'confirmed',
      paymentMethod: 'clinic_cash',
      paymentStatus: 'pending',
      source,
      notes: notes.trim(),
      reminderSent: false,
    });
    if (!res.ok) {
      setFormError(res.error || 'No se pudo registrar la cita.');
      return;
    }
    setOwnerName('');
    setOwnerPhone('');
    setPetName('');
    setNotes('');
    setFilterDate(date);
    setActiveTab('calendar');
  };

  return (
    <AppShell
      role="reception"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onLogout={onLogout}
    >
      {activeTab === 'calendar' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#102026]">
                Agenda centralizada de clínica
              </h1>
              <p className="mt-1 text-sm text-[#52676F]">
                Visualiza y coordina las citas de todos los médicos para evitar empalmes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('manual')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#00796B] text-white text-sm font-semibold hover:bg-[#006357] cursor-pointer shrink-0"
            >
              <CalendarPlus className="w-4 h-4" />
              Registrar cita manual
            </button>
          </div>

          <div className="rounded-2xl bg-white border border-[#E2EBE8] p-4 flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-[#52676F] flex items-center gap-2">
              Fecha:
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="min-h-[38px] px-3 rounded-xl border border-[#DCE7E3] text-sm text-[#102026] tabular-nums"
              />
            </label>
            <label className="text-xs font-medium text-[#52676F] flex items-center gap-2">
              Médico:
              <select
                value={filterVetId}
                onChange={(e) => setFilterVetId(e.target.value)}
                className="min-h-[38px] px-3 rounded-xl border border-[#DCE7E3] text-sm text-[#102026] bg-white"
              >
                <option value="all">Todos los médicos</option>
                {state.vets.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </label>
            {filterDate && (
              <button
                type="button"
                onClick={() => setFilterDate('')}
                className="text-xs font-semibold text-[#00796B] hover:underline cursor-pointer ml-auto"
              >
                Ver todas las fechas
              </button>
            )}
          </div>

          {visibleAppointments.length === 0 ? (
            <EmptyState
              icon={<CalendarRange className="w-8 h-8" />}
              title="Sin citas en esta vista"
              description="Cambia la fecha o médico seleccionado, o registra una nueva cita recibida por teléfono o WhatsApp."
              actionLabel="Registrar cita manual"
              onAction={() => setActiveTab('manual')}
            />
          ) : (
            <div className="rounded-2xl bg-white border border-[#E2EBE8] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E2EBE8] text-xs text-[#52676F]">
                      <th className="py-3 px-4 font-medium">Hora</th>
                      <th className="py-3 px-4 font-medium">Paciente y dueño</th>
                      <th className="py-3 px-4 font-medium">Médico</th>
                      <th className="py-3 px-4 font-medium">Canal</th>
                      <th className="py-3 px-4 font-medium">Estado</th>
                      <th className="py-3 px-4 font-medium text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleAppointments.map((apt) => {
                      const st = STATUS_LABELS[apt.status];
                      return (
                        <tr key={apt.id} className="border-b border-[#EEF3F1] last:border-b-0 hover:bg-[#F9FBFA]">
                          <td className="py-3 px-4 font-mono text-xs tabular-nums font-semibold text-[#102026] whitespace-nowrap">
                            {apt.time}
                            <div className="text-[11px] font-normal text-[#60757D]">
                              {formatShortDate(apt.date)}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-[#102026]">{apt.petName}</p>
                            <p className="text-xs text-[#52676F]">
                              {apt.ownerName} · {apt.serviceName}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-[#3B5158] whitespace-nowrap">
                            {apt.vetName}
                            <div className="text-xs text-[#60757D]">{MODALITY_LABELS[apt.modality]}</div>
                          </td>
                          <td className="py-3 px-4 text-xs text-[#52676F] whitespace-nowrap capitalize">
                            {apt.source === 'app'
                              ? 'App'
                              : apt.source === 'phone'
                              ? 'Teléfono'
                              : apt.source === 'whatsapp'
                              ? 'WhatsApp'
                              : 'Mostrador'}
                          </td>
                          <td className={`py-3 px-4 text-xs font-semibold whitespace-nowrap ${st.color}`}>
                            {st.label}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {(apt.status === 'pending' || apt.status === 'confirmed') && (
                              <button
                                type="button"
                                onClick={() => updateAppointmentStatus(apt.id, 'checked_in')}
                                className="px-3 py-1.5 rounded-lg bg-[#00796B] text-white text-xs font-semibold cursor-pointer"
                              >
                                Check-in
                              </button>
                            )}
                            {apt.status === 'checked_in' && (
                              <button
                                type="button"
                                onClick={() => updateAppointmentStatus(apt.id, 'in_progress')}
                                className="px-3 py-1.5 rounded-lg bg-[#102026] text-white text-xs font-semibold cursor-pointer"
                              >
                                Pasar a consulta
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'manual' && (
        <div className="max-w-2xl space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#102026]">
              Registro de cita manual
            </h1>
            <p className="mt-1 text-sm text-[#52676F]">
              Agenda pacientes que llaman por teléfono, WhatsApp o acuden a mostrador. El sistema valida automáticamente que no existan empalmes.
            </p>
          </div>

          <form onSubmit={handleManualSubmit} className="rounded-2xl bg-white border border-[#E2EBE8] p-5 sm:p-6 space-y-4">
            {formError && (
              <p className="text-xs font-medium text-[#DC2626] bg-[#FEF2F2] border border-[#F5C6C6] rounded-xl px-3.5 py-2.5">
                {formError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-[#52676F] mb-1">Médico veterinario</label>
                <select
                  value={vetId || state.vets[0]?.id || ''}
                  onChange={(e) => setVetId(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm bg-white"
                >
                  {state.vets.length === 0 ? (
                    <option value="">Sin médicos disponibles</option>
                  ) : (
                    state.vets.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52676F] mb-1">Canal de solicitud</label>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value as 'phone' | 'whatsapp' | 'walk_in')}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm bg-white"
                >
                  <option value="whatsapp">WhatsApp</option>
                  <option value="phone">Teléfono</option>
                  <option value="walk_in">Mostrador / sin cita previa</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52676F] mb-1">Nombre del dueño</label>
                <input required value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52676F] mb-1">Teléfono / WhatsApp</label>
                <input required value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)} placeholder="+52 55..." className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm tabular-nums" />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52676F] mb-1">Nombre de la mascota</label>
                <input required value={petName} onChange={(e) => setPetName(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52676F] mb-1">Servicio</label>
                <input required value={serviceName} onChange={(e) => setServiceName(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52676F] mb-1">Fecha</label>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm tabular-nums" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52676F] mb-1">Hora</label>
                <select value={time} onChange={(e) => setTime(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm bg-white tabular-nums">
                  {HOURS.map((h) => (
                    <option key={h} value={h}>
                      {h} hrs
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#52676F] mb-1">Modalidad</label>
                <select value={modality} onChange={(e) => setModality(e.target.value as Modality)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm bg-white">
                  <option value="clinic">En clínica</option>
                  <option value="home">A domicilio</option>
                  <option value="video">Videoconsulta</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52676F] mb-1">Costo estimado (MXN)</label>
                <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm tabular-nums" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#52676F] mb-1">Notas de recepción</label>
              <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Motivo breve o indicaciones" className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[#00796B] text-white text-sm font-semibold hover:bg-[#006357] cursor-pointer"
            >
              Guardar cita en agenda centralizada
            </button>
          </form>
        </div>
      )}

      {activeTab === 'checkin' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#102026]">
              Confirmación, check-in y pagos en mostrador
            </h1>
            <p className="mt-1 text-sm text-[#52676F]">
              Envía recordatorios a clientes, registra llegadas y cobra consultas pendientes en recepción.
            </p>
          </div>

          {pendingCheckIn.length === 0 ? (
            <EmptyState
              icon={<ClipboardCheck className="w-8 h-8" />}
              title="No hay pacientes pendientes en mostrador"
              description="Las citas confirmadas o por cobrar aparecerán aquí durante el día."
            />
          ) : (
            <div className="space-y-3">
              {pendingCheckIn.map((apt) => {
                const st = STATUS_LABELS[apt.status];
                const chosenMethod = payMethodMap[apt.id] || 'clinic_card';
                return (
                  <div
                    key={apt.id}
                    className="rounded-2xl bg-white border border-[#E2EBE8] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-[#00796B] tabular-nums">{apt.time}</span>
                        <h3 className="font-display text-base font-bold text-[#102026]">
                          {apt.petName} — {apt.ownerName}
                        </h3>
                        <span className={`text-xs font-semibold ${st.color}`}>{st.label}</span>
                      </div>
                      <p className="text-xs text-[#52676F] tabular-nums">
                        {formatShortDate(apt.date)} · {apt.vetName} · {apt.serviceName} ·{' '}
                        {PAYMENT_LABELS[apt.paymentMethod]} ({apt.paymentStatus === 'paid' ? 'Pagado' : 'Por cobrar'})
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => sendAppointmentReminder(apt.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl border border-[#DCE7E3] text-xs font-medium text-[#102026] hover:bg-[#F6F9F8] cursor-pointer"
                      >
                        <Bell className="w-3.5 h-3.5 text-[#00796B]" />
                        {apt.reminderSent ? 'Reenviar aviso' : 'Enviar recordatorio'}
                      </button>

                      {apt.status !== 'checked_in' && (
                        <button
                          type="button"
                          onClick={() => updateAppointmentStatus(apt.id, 'checked_in')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-[#00796B] text-white text-xs font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Registrar llegada
                        </button>
                      )}

                      {apt.paymentStatus === 'pending' && (
                        <div className="flex items-center gap-1.5">
                          <select
                            value={chosenMethod}
                            onChange={(e) =>
                              setPayMethodMap((m) => ({ ...m, [apt.id]: e.target.value as PaymentMethod }))
                            }
                            className="min-h-[38px] px-2.5 rounded-xl border border-[#DCE7E3] text-xs bg-white"
                          >
                            <option value="clinic_card">Tarjeta</option>
                            <option value="clinic_cash">Efectivo</option>
                            <option value="transfer">Transferencia</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => registerCounterPayment(apt.id, chosenMethod, 'paid')}
                            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-[#102026] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            Cobrar {formatCurrency(apt.price)}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
