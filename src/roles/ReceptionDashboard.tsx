import {
  Bell,
  CalendarPlus,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { AppShell, type NavItem } from '../components/AppShell';
import { EmptyState } from '../components/EmptyState';
import {
  formatCurrency,
  formatShortDate,
  getAvailableTimeSlots,
  MODALITY_LABELS,
  PAYMENT_LABELS,
  STATUS_LABELS,
  todayISO,
} from '../components/labels';
import { usePetDoctor } from '../store/PetDoctorContext';
import type { Appointment, Modality, PaymentMethod } from '../types';

interface ReceptionDashboardProps {
  onLogout: () => void;
}

export function ReceptionDashboard({ onLogout }: ReceptionDashboardProps) {
  const {
    state,
    setActiveClinicId,
    createAppointment,
    updateAppointmentStatus,
    rescheduleAppointment,
    registerCounterPayment,
    sendAppointmentReminder,
  } = usePetDoctor();

  const [activeTab, setActiveTab] = useState('calendar');
  const [viewMode, setViewMode] = useState<'columns' | 'table'>('columns');
  const [filterDate, setFilterDate] = useState(todayISO());
  const [filterVetId, setFilterVetId] = useState('all');
  const [checkInOnlySelectedDate, setCheckInOnlySelectedDate] = useState(false);

  // Manual appointment form
  const [vetId, setVetId] = useState('');
  const [linkedPetId, setLinkedPetId] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [petName, setPetName] = useState('');
  const [serviceName, setServiceName] = useState('Consulta general');
  const [price, setPrice] = useState('650');
  const [date, setDate] = useState(todayISO());
  const [time, setTime] = useState('');
  const [modality, setModality] = useState<Modality>('clinic');
  const [source, setSource] = useState<'phone' | 'whatsapp' | 'walk_in'>('whatsapp');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  // Reschedule modal
  const [rescheduleApt, setRescheduleApt] = useState<Appointment | null>(null);
  const [resDate, setResDate] = useState(todayISO());
  const [resTime, setResTime] = useState('');
  const [resError, setResError] = useState('');

  // Counter payment selection map
  const [payMethodMap, setPayMethodMap] = useState<Record<string, PaymentMethod>>({});

  // Build clinic list strictly from existing verified/active clinics
  const clinics = useMemo(() => {
    const map = new Map<string, string>();
    for (const v of state.vets) {
      if (!map.has(v.clinicId)) {
        map.set(v.clinicId, v.clinicName);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [state.vets]);

  const currentClinicId =
    clinics.find((c) => c.id === state.activeClinicId)?.id || clinics[0]?.id || '';

  const clinicVets = useMemo(
    () => state.vets.filter((v) => v.clinicId === currentClinicId),
    [state.vets, currentClinicId]
  );

  const clinicAppointments = useMemo(
    () => state.appointments.filter((a) => a.clinicId === currentClinicId),
    [state.appointments, currentClinicId]
  );

  const visibleAppointments = clinicAppointments
    .filter((a) => (filterVetId === 'all' ? true : a.vetId === filterVetId))
    .filter((a) => (!filterDate ? true : a.date === filterDate))
    .sort((a, b) => a.time.localeCompare(b.time));

  const waitingCount = clinicAppointments.filter((a) => a.status === 'checked_in').length;
  const pendingCheckIn = clinicAppointments.filter((a) => {
    if (a.status === 'cancelled') return false;
    if (checkInOnlySelectedDate && filterDate && a.date !== filterDate) return false;
    return (
      a.status === 'confirmed' ||
      a.status === 'pending' ||
      a.status === 'checked_in' ||
      a.paymentStatus === 'pending'
    );
  });

  const selectedManualVet = clinicVets.find((v) => v.id === vetId) || clinicVets[0] || null;
  const manualSlots = useMemo(() => {
    if (!selectedManualVet) return [];
    return getAvailableTimeSlots(selectedManualVet, state.appointments, date, 30);
  }, [selectedManualVet, state.appointments, date]);

  const rescheduleSlots = useMemo(() => {
    if (!rescheduleApt) return [];
    const v = clinicVets.find((vet) => vet.id === rescheduleApt.vetId);
    if (!v) return [];
    return getAvailableTimeSlots(v, state.appointments, resDate, rescheduleApt.durationMin || 30, rescheduleApt.id);
  }, [rescheduleApt, clinicVets, state.appointments, resDate]);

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

  const handleLinkExistingPet = (petId: string) => {
    setLinkedPetId(petId);
    if (!petId) {
      setPetName('');
      setOwnerName('');
      setOwnerPhone('');
      return;
    }
    const pet = state.pets.find((p) => p.id === petId);
    if (pet) {
      setPetName(pet.name);
      setOwnerName(pet.ownerName);
      setOwnerPhone(pet.ownerPhone);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!selectedManualVet) {
      setFormError('No hay médicos registrados en esta clínica.');
      return;
    }
    if (!time) {
      setFormError('Selecciona un horario disponible.');
      return;
    }
    const linkedPet = linkedPetId ? state.pets.find((p) => p.id === linkedPetId) : null;

    const res = createAppointment({
      vetId: selectedManualVet.id,
      vetName: selectedManualVet.name,
      clinicId: selectedManualVet.clinicId,
      clinicName: selectedManualVet.clinicName,
      petId: linkedPet ? linkedPet.id : `pet-manual-${Date.now()}`,
      petName: petName.trim(),
      ownerId: linkedPet ? linkedPet.ownerId : `owner-manual-${Date.now()}`,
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
    setLinkedPetId('');
    setOwnerName('');
    setOwnerPhone('');
    setPetName('');
    setNotes('');
    setTime('');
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
      {/* Active Clinic Switcher */}
      {clinics.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2EBE8]">
          <div>
            <p className="text-xs text-[#52676F]">Clínica activa</p>
            <p className="font-display text-sm font-semibold text-[#102026]">
              {clinics.find((c) => c.id === currentClinicId)?.name} · {clinicVets.length} médico(s)
            </p>
          </div>
          {clinics.length > 1 && (
            <select
              value={currentClinicId}
              onChange={(e) => {
                setActiveClinicId(e.target.value);
                setFilterVetId('all');
                setVetId('');
              }}
              className="min-h-[38px] px-3 rounded-xl border border-[#DCE7E3] text-sm bg-white"
              aria-label="Seleccionar clínica"
            >
              {clinics.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {activeTab === 'calendar' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#102026]">
                Agenda centralizada de clínica
              </h1>
              <p className="mt-1 text-sm text-[#52676F]">
                Visualiza las citas de todos los médicos de esta clínica para evitar empalmes.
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

          <div className="rounded-2xl bg-white border border-[#E2EBE8] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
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
                  <option value="all">Todos</option>
                  {clinicVets.map((v) => (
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
                  className="text-xs font-semibold text-[#00796B] hover:underline cursor-pointer"
                >
                  Todas las fechas
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-[#F1F6F4] rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('columns')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  viewMode === 'columns' ? 'bg-white text-[#102026] shadow-xs' : 'text-[#52676F]'
                }`}
              >
                Por médico
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  viewMode === 'table' ? 'bg-white text-[#102026] shadow-xs' : 'text-[#52676F]'
                }`}
              >
                Tabla
              </button>
            </div>
          </div>

          {clinicVets.length === 0 ? (
            <EmptyState
              icon={<CalendarRange className="w-8 h-8" />}
              title="Sin clínicas o médicos registrados"
              description="Cuando se registre un médico veterinario en el sistema, podrás administrar la agenda centralizada de su clínica aquí."
            />
          ) : viewMode === 'columns' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {clinicVets
                .filter((v) => filterVetId === 'all' || v.id === filterVetId)
                .map((vet) => {
                  const vetDayApts = visibleAppointments.filter((a) => a.vetId === vet.id);
                  return (
                    <div key={vet.id} className="rounded-2xl bg-white border border-[#E2EBE8] overflow-hidden">
                      <div className="px-5 py-3.5 border-b border-[#EEF3F1] bg-[#F9FBFA] flex items-center justify-between">
                        <div>
                          <h3 className="font-display text-sm font-bold text-[#102026]">{vet.name}</h3>
                          <p className="text-xs text-[#52676F] tabular-nums">
                            {vetDayApts.length} cita(s) {filterDate ? `el ${formatShortDate(filterDate)}` : ''}
                          </p>
                        </div>
                      </div>
                      {vetDayApts.length === 0 ? (
                        <p className="p-5 text-xs text-[#60757D]">Sin citas programadas para este filtro.</p>
                      ) : (
                        <div className="divide-y divide-[#EEF3F1]">
                          {vetDayApts.map((apt) => {
                            const st = STATUS_LABELS[apt.status];
                            return (
                              <div key={apt.id} className="p-4 space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <span className="font-mono text-xs font-bold text-[#00796B] tabular-nums mr-2">
                                      {apt.time}
                                    </span>
                                    <span className="text-sm font-semibold text-[#102026]">{apt.petName}</span>
                                    <p className="text-xs text-[#52676F]">
                                      {apt.ownerName} · {apt.serviceName} · {MODALITY_LABELS[apt.modality]}
                                    </p>
                                  </div>
                                  <span className={`text-xs font-semibold shrink-0 ${st.color}`}>{st.label}</span>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  {(apt.status === 'pending' || apt.status === 'confirmed') && (
                                    <button
                                      type="button"
                                      onClick={() => updateAppointmentStatus(apt.id, 'checked_in')}
                                      className="px-2.5 py-1 rounded-lg bg-[#00796B] text-white text-xs font-semibold cursor-pointer"
                                    >
                                      Check-in
                                    </button>
                                  )}
                                  {apt.status !== 'completed' && apt.status !== 'cancelled' && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setRescheduleApt(apt);
                                          setResDate(apt.date);
                                          setResTime('');
                                          setResError('');
                                        }}
                                        className="px-2.5 py-1 rounded-lg border border-[#DCE7E3] text-xs font-medium text-[#3B5158] cursor-pointer"
                                      >
                                        Reagendar
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => updateAppointmentStatus(apt.id, 'cancelled')}
                                        className="px-2.5 py-1 rounded-lg text-xs text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                                      >
                                        Cancelar
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          ) : visibleAppointments.length === 0 ? (
            <EmptyState
              icon={<CalendarRange className="w-8 h-8" />}
              title="Sin citas en esta vista"
              description="Cambia la fecha o médico seleccionado, o registra una nueva cita."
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
                      <th className="py-3 px-4 font-medium">Estado</th>
                      <th className="py-3 px-4 font-medium text-right">Acciones</th>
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
                          </td>
                          <td className={`py-3 px-4 text-xs font-semibold whitespace-nowrap ${st.color}`}>
                            {st.label}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                            {(apt.status === 'pending' || apt.status === 'confirmed') && (
                              <button
                                type="button"
                                onClick={() => updateAppointmentStatus(apt.id, 'checked_in')}
                                className="px-2.5 py-1.5 rounded-lg bg-[#00796B] text-white text-xs font-semibold cursor-pointer"
                              >
                                Check-in
                              </button>
                            )}
                            {apt.status !== 'completed' && apt.status !== 'cancelled' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRescheduleApt(apt);
                                  setResDate(apt.date);
                                  setResTime('');
                                  setResError('');
                                }}
                                className="px-2.5 py-1.5 rounded-lg border border-[#DCE7E3] text-xs font-medium text-[#3B5158] cursor-pointer"
                              >
                                Reagendar
                              </button>
                            )}
                            {apt.status !== 'completed' && apt.status !== 'cancelled' && (
                              <button
                                type="button"
                                onClick={() => updateAppointmentStatus(apt.id, 'cancelled')}
                                className="px-2.5 py-1.5 rounded-lg text-xs text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                              >
                                Cancelar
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
              Vincula un paciente existente o da de alta uno nuevo por teléfono, WhatsApp o mostrador. Los horarios ocupados se bloquean automáticamente.
            </p>
          </div>

          <form onSubmit={handleManualSubmit} className="rounded-2xl bg-white border border-[#E2EBE8] p-5 sm:p-6 space-y-4">
            {formError && (
              <p className="text-xs font-medium text-[#DC2626] bg-[#FEF2F2] border border-[#F5C6C6] rounded-xl px-3.5 py-2.5">
                {formError}
              </p>
            )}

            {state.pets.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-[#52676F] mb-1">
                  Vincular a paciente registrado (opcional)
                </label>
                <select
                  value={linkedPetId}
                  onChange={(e) => handleLinkExistingPet(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm bg-white"
                >
                  <option value="">Nuevo paciente (captura manual)</option>
                  {state.pets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.species}) — {p.ownerName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-[#52676F] mb-1">Médico veterinario</label>
                <select
                  value={selectedManualVet?.id || ''}
                  onChange={(e) => {
                    setVetId(e.target.value);
                    setTime('');
                  }}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm bg-white"
                >
                  {clinicVets.length === 0 ? (
                    <option value="">Sin médicos en esta clínica</option>
                  ) : (
                    clinicVets.map((v) => (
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
                <input type="date" min={todayISO()} value={date} onChange={(e) => { setDate(e.target.value); setTime(''); }} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm tabular-nums" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52676F] mb-1">Modalidad</label>
                <select value={modality} onChange={(e) => setModality(e.target.value as Modality)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm bg-white">
                  <option value="clinic">En clínica</option>
                  <option value="home">A domicilio</option>
                  <option value="video">Videoconsulta</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#52676F] mb-2">
                Horarios disponibles para {formatShortDate(date)}
              </label>
              {manualSlots.length === 0 ? (
                <p className="text-xs text-[#B45309]">El médico seleccionado no labora en esta fecha.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {manualSlots.map((slot) => (
                    <button
                      key={slot.time}
                      type="button"
                      disabled={!slot.available}
                      title={
                        slot.available
                          ? 'Horario disponible'
                          : slot.reason === 'blocked'
                          ? 'Horario bloqueado'
                          : slot.reason === 'past'
                          ? 'Horario pasado'
                          : 'Horario ocupado'
                      }
                      onClick={() => {
                        setTime(slot.time);
                        setFormError('');
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-mono tabular-nums ${
                        !slot.available
                          ? 'bg-[#EDF2F0] text-[#94A8A2] line-through cursor-not-allowed'
                          : time === slot.time
                          ? 'bg-[#00796B] text-white border-[#00796B] cursor-pointer'
                          : 'bg-white border-[#DCE7E3] cursor-pointer'
                      }`}
                    >
                      {slot.time}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#52676F] mb-1">Costo estimado (MXN)</label>
                <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm tabular-nums" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52676F] mb-1">Notas de recepción</label>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Motivo breve o indicaciones" className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
              </div>
            </div>

            <button
              type="submit"
              disabled={!time}
              className="w-full min-h-[44px] rounded-xl bg-[#00796B] text-white text-sm font-semibold hover:bg-[#006357] cursor-pointer disabled:opacity-50"
            >
              Guardar cita en agenda centralizada
            </button>
          </form>
        </div>
      )}

      {activeTab === 'checkin' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#102026]">
                Confirmación, check-in y pagos en mostrador
              </h1>
              <p className="mt-1 text-sm text-[#52676F]">
                Envía recordatorios, registra llegadas y cobra consultas pendientes de la clínica.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-[#3B5158] cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={checkInOnlySelectedDate}
                onChange={(e) => setCheckInOnlySelectedDate(e.target.checked)}
                className="accent-[#00796B]"
              />
              <span>Solo fecha {formatShortDate(filterDate || todayISO())}</span>
            </label>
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

                      {(apt.status === 'pending' || apt.status === 'confirmed') && (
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

      {/* Reschedule Modal */}
      {rescheduleApt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102026]/45 backdrop-blur-xs p-4"
          onClick={() => setRescheduleApt(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!resTime) return setResError('Selecciona una hora disponible.');
              const res = rescheduleAppointment(rescheduleApt.id, resDate, resTime);
              if (!res.ok) return setResError(res.error || 'Horario no disponible.');
              setRescheduleApt(null);
            }}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-[#E2EBE8] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-base font-bold text-[#102026]">
              Reagendar — {rescheduleApt.petName}
            </h3>
            {resError && <p className="text-xs text-[#DC2626]">{resError}</p>}
            <input type="date" min={todayISO()} value={resDate} onChange={(e) => { setResDate(e.target.value); setResTime(''); }} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm tabular-nums" />
            <div className="flex flex-wrap gap-2">
              {rescheduleSlots.length === 0 ? (
                <p className="text-xs text-[#B45309]">Sin horario laboral en esta fecha.</p>
              ) : (
                rescheduleSlots.map((slot) => (
                  <button
                    key={slot.time}
                    type="button"
                    disabled={!slot.available}
                    title={
                      slot.available
                        ? 'Horario disponible'
                        : slot.reason === 'blocked'
                        ? 'Horario bloqueado'
                        : slot.reason === 'past'
                        ? 'Horario pasado'
                        : 'Horario ocupado'
                    }
                    onClick={() => setResTime(slot.time)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-mono tabular-nums ${
                      !slot.available ? 'bg-[#EDF2F0] text-[#94A8A2] line-through cursor-not-allowed' : resTime === slot.time ? 'bg-[#00796B] text-white border-[#00796B] cursor-pointer' : 'bg-white border-[#DCE7E3] cursor-pointer'
                    }`}
                  >
                    {slot.time}
                  </button>
                ))
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRescheduleApt(null)} className="px-4 py-2 rounded-xl border border-[#DCE7E3] text-sm cursor-pointer">Cancelar</button>
              <button type="submit" disabled={!resTime} className="px-4 py-2 rounded-xl bg-[#00796B] text-white text-sm font-semibold cursor-pointer disabled:opacity-50">Guardar</button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
