import {
  Calendar,
  CreditCard,
  FileText,
  MessageCircle,
  Plus,
  Star,
  Trash2,
  UserRound,
  Video,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { AppShell, type NavItem } from '../components/AppShell';
import { EmptyState } from '../components/EmptyState';
import {
  formatCurrency,
  formatShortDate,
  MODALITY_LABELS,
  STATUS_LABELS,
  todayISO,
  VERIFICATION_LABELS,
} from '../components/labels';
import { PrescriptionModal } from '../components/PrescriptionModal';
import { VideoChatModal } from '../components/VideoChatModal';
import { usePetDoctor } from '../store/PetDoctorContext';
import type { Appointment, MedicalRecord, PrescriptionItem } from '../types';

interface VetDashboardProps {
  onLogout: () => void;
}

export function VetDashboard({ onLogout }: VetDashboardProps) {
  const {
    state,
    setActiveVetId,
    updateAppointmentStatus,
    addBlockedSlot,
    removeBlockedSlot,
    addMedicalRecord,
    replyToReview,
    updateVetProfile,
    registerVet,
    changeVetPlan,
  } = usePetDoctor();

  const [activeTab, setActiveTab] = useState('agenda');
  const [blockDate, setBlockDate] = useState(todayISO());
  const [blockStart, setBlockStart] = useState('14:00');
  const [blockEnd, setBlockEnd] = useState('15:00');
  const [blockReason, setBlockReason] = useState('');

  // Clinical consultation modal
  const [consultingApt, setConsultingApt] = useState<Appointment | null>(null);
  const [recWeight, setRecWeight] = useState('');
  const [recTemp, setRecTemp] = useState('38.5');
  const [recSymptoms, setRecSymptoms] = useState('');
  const [recDiagnosis, setRecDiagnosis] = useState('');
  const [recNotes, setRecNotes] = useState('');
  const [recFollowUp, setRecFollowUp] = useState('');
  const [recVaccine, setRecVaccine] = useState('');
  const [recVaccineNext, setRecVaccineNext] = useState('');
  const [medList, setMedList] = useState<PrescriptionItem[]>([
    { medication: '', dose: '', frequency: '', duration: '' },
  ]);

  const [openPrescription, setOpenPrescription] = useState<MedicalRecord | null>(null);
  const [chatAppointment, setChatAppointment] = useState<{ apt: Appointment; mode: 'chat' | 'video' } | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Register new vet form (when empty)
  const [newVetName, setNewVetName] = useState('');
  const [newVetClinic, setNewVetClinic] = useState('');
  const [newVetLicense, setNewVetLicense] = useState('');
  const [newVetZone, setNewVetZone] = useState('');
  const [newVetPrice, setNewVetPrice] = useState('650');

  // Edit profile state
  const currentVet =
    state.vets.find((v) => v.id === state.activeVetId) || state.vets[0] || null;
  const [bioDraft, setBioDraft] = useState(currentVet?.bio || '');
  const [srvName, setSrvName] = useState('');
  const [srvPrice, setSrvPrice] = useState('600');

  const vetAppointments = currentVet
    ? state.appointments.filter((a) => a.vetId === currentVet.id)
    : [];
  const vetReviews = currentVet
    ? state.reviews.filter((r) => r.vetId === currentVet.id)
    : [];
  const vetRecords = currentVet
    ? state.medicalRecords.filter((r) => r.vetId === currentVet.id)
    : [];
  const vetInvoices = currentVet
    ? state.invoices.filter((i) => i.vetId === currentVet.id)
    : [];

  const navItems: NavItem[] = [
    {
      id: 'agenda',
      label: 'Agenda y citas',
      shortLabel: 'Agenda',
      icon: Calendar,
      badge: vetAppointments.filter((a) => a.status === 'pending' || a.status === 'checked_in').length,
    },
    { id: 'records', label: 'Expediente y recetas', shortLabel: 'Expediente', icon: FileText },
    { id: 'reviews', label: 'Reseñas y reputación', shortLabel: 'Reseñas', icon: Star },
    { id: 'profile', label: 'Perfil profesional', shortLabel: 'Perfil', icon: UserRound },
    { id: 'billing', label: 'Pagos y plan', shortLabel: 'Plan', icon: CreditCard },
  ];

  const startConsultation = (apt: Appointment) => {
    const pet = state.pets.find((p) => p.id === apt.petId);
    setConsultingApt(apt);
    setRecWeight(String(pet?.weightKg || 10));
    setRecTemp('38.5');
    setRecSymptoms(apt.notes || '');
    setRecDiagnosis('');
    setRecNotes('');
    setRecFollowUp('');
    setRecVaccine('');
    setRecVaccineNext('');
    setMedList([{ medication: '', dose: '', frequency: '', duration: '' }]);
    updateAppointmentStatus(apt.id, 'in_progress');
  };

  const handleSaveConsultation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!consultingApt || !currentVet) return;
    const cleanMeds = medList.filter((m) => m.medication.trim());
    const newVacs = recVaccine.trim()
      ? [
          {
            name: recVaccine.trim(),
            appliedDate: todayISO(),
            nextDueDate: recVaccineNext || todayISO(),
            vetName: currentVet.name,
            batch: `PD-${Math.floor(1000 + Math.random() * 9000)}`,
            status: 'applied' as const,
          },
        ]
      : undefined;

    const recordPayload: Omit<MedicalRecord, 'id'> = {
      appointmentId: consultingApt.id,
      petId: consultingApt.petId,
      petName: consultingApt.petName,
      vetId: currentVet.id,
      vetName: currentVet.name,
      clinicName: currentVet.clinicName,
      licenseNumber: currentVet.licenseNumber,
      date: todayISO(),
      weightKg: Number(recWeight) || 10,
      temperatureC: Number(recTemp) || undefined,
      symptoms: recSymptoms.trim() || 'Consulta de revisión',
      diagnosis: recDiagnosis.trim(),
      notes: recNotes.trim(),
      nextFollowUpDate: recFollowUp || undefined,
      prescription: cleanMeds,
      vaccinesApplied: recVaccine.trim() ? [recVaccine.trim()] : undefined,
    };

    addMedicalRecord(recordPayload, newVacs);
    setOpenPrescription({ ...recordPayload, id: `REC-${Date.now().toString().slice(-4)}` });
    setConsultingApt(null);
  };

  const handleRegisterNewVet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVetName.trim() || !newVetClinic.trim()) return;
    registerVet({
      name: newVetName.trim(),
      clinicName: newVetClinic.trim(),
      clinicId: `clinic-${Date.now()}`,
      photoUrl: '',
      clinicPhotoUrl: '',
      licenseNumber: newVetLicense.trim() || 'CED-PENDIENTE',
      legalDocName: 'Cédula profesional cargada.pdf',
      verificationStatus: 'pending',
      bio: 'Médico veterinario registrado en Pet Doctor.',
      specialties: state.specialties.slice(0, 2).map((s) => s.id),
      services: [
        {
          id: `srv-${Date.now()}`,
          name: 'Consulta general',
          price: Number(newVetPrice) || 650,
          durationMin: 30,
          modality: ['clinic', 'video'],
        },
      ],
      address: newVetZone.trim() || 'Por definir',
      zone: newVetZone.trim() || 'Centro',
      city: 'Ciudad de México',
      distanceKm: 2.0,
      mapX: 50,
      mapY: 50,
      is24Hours: false,
      availableToday: true,
      emergencyPhone: '',
      whatsapp: '',
      rating: 5,
      reviewsCount: 0,
      paymentMethods: ['Efectivo', 'Tarjeta'],
      planId: 'basic',
      profileViews: 0,
      profileClicks: 0,
      consultationDurationMin: 30,
      schedule: [
        { day: 'Lun', active: true, start: '09:00', end: '18:00' },
        { day: 'Mar', active: true, start: '09:00', end: '18:00' },
        { day: 'Mié', active: true, start: '09:00', end: '18:00' },
        { day: 'Jue', active: true, start: '09:00', end: '18:00' },
        { day: 'Vie', active: true, start: '09:00', end: '18:00' },
        { day: 'Sáb', active: false, start: '10:00', end: '14:00' },
        { day: 'Dom', active: false, start: '10:00', end: '14:00' },
      ],
      blockedSlots: [],
      joinedAt: todayISO(),
      monthlyRevenue: 0,
    });
    setNewVetName('');
    setNewVetClinic('');
    setNewVetLicense('');
    setNewVetZone('');
  };

  if (!currentVet) {
    return (
      <AppShell role="vet" navItems={navItems} activeTab={activeTab} onTabChange={setActiveTab} onLogout={onLogout}>
        <div className="max-w-lg mx-auto space-y-5">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#102026]">
              Registrar perfil veterinario
            </h1>
            <p className="mt-1 text-sm text-[#52676F]">
              Da de alta tus datos y cédula profesional para que el Administrador valide y publique tu perfil.
            </p>
          </div>
          <form onSubmit={handleRegisterNewVet} className="rounded-2xl bg-white border border-[#E2EBE8] p-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#52676F] mb-1">Nombre completo</label>
              <input required value={newVetName} onChange={(e) => setNewVetName(e.target.value)} placeholder="Dra. / Dr. Nombre Apellido" className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#52676F] mb-1">Clínica o consultorio</label>
              <input required value={newVetClinic} onChange={(e) => setNewVetClinic(e.target.value)} placeholder="Nombre de la clínica" className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#52676F] mb-1">Cédula profesional</label>
                <input required value={newVetLicense} onChange={(e) => setNewVetLicense(e.target.value)} placeholder="CED-0000000" className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52676F] mb-1">Precio consulta (MXN)</label>
                <input type="number" value={newVetPrice} onChange={(e) => setNewVetPrice(e.target.value)} className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7E3] text-sm tabular-nums" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#52676F] mb-1">Colonia / ubicación</label>
              <input value={newVetZone} onChange={(e) => setNewVetZone(e.target.value)} placeholder="Ej. Roma Norte" className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
            </div>
            <button type="submit" className="w-full min-h-[44px] rounded-xl bg-[#00796B] text-white text-sm font-semibold hover:bg-[#006357] cursor-pointer">
              Enviar perfil a validación
            </button>
          </form>
        </div>
      </AppShell>
    );
  }

  const verMeta = VERIFICATION_LABELS[currentVet.verificationStatus];

  return (
    <AppShell
      role="vet"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onLogout={onLogout}
    >
      {/* Active vet switcher when clinic has multiple vets */}
      {state.vets.length > 1 && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2EBE8]">
          <div>
            <p className="text-xs text-[#52676F]">
              {currentVet.clinicName} · <span className={`font-semibold ${verMeta.color}`}>{verMeta.label}</span>
            </p>
            <p className="font-display text-sm font-semibold text-[#102026]">
              Cédula {currentVet.licenseNumber}
            </p>
          </div>
          <select
            value={currentVet.id}
            onChange={(e) => {
              setActiveVetId(e.target.value);
              const next = state.vets.find((v) => v.id === e.target.value);
              if (next) setBioDraft(next.bio);
            }}
            className="min-h-[38px] px-3 rounded-xl border border-[#DCE7E3] text-sm bg-white"
            aria-label="Seleccionar médico activo"
          >
            {state.vets.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {activeTab === 'agenda' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#102026]">
              Agenda y disponibilidad
            </h1>
            <p className="mt-1 text-sm text-[#52676F]">
              Confirma citas, inicia consultas clínicas o bloquea horarios por descanso y vacaciones.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-3">
              {vetAppointments.length === 0 ? (
                <EmptyState
                  icon={<Calendar className="w-8 h-8" />}
                  title="Sin citas programadas"
                  description="Las reservas realizadas por dueños de mascota o por recepción aparecerán en este calendario."
                />
              ) : (
                vetAppointments.map((apt) => {
                  const st = STATUS_LABELS[apt.status];
                  return (
                    <div key={apt.id} className="rounded-2xl bg-white border border-[#E2EBE8] p-5 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-bold text-[#00796B] tabular-nums">
                              {apt.time}
                            </span>
                            <h3 className="font-display text-base font-bold text-[#102026]">
                              {apt.petName} · {apt.serviceName}
                            </h3>
                            <span className={`text-xs font-semibold ${st.color}`}>{st.label}</span>
                          </div>
                          <p className="text-xs text-[#52676F] mt-1 tabular-nums">
                            {formatShortDate(apt.date)} · Dueño: {apt.ownerName} ({apt.ownerPhone}) · {MODALITY_LABELS[apt.modality]}
                          </p>
                          {apt.notes && (
                            <p className="text-xs text-[#3B5158] mt-1">Nota: {apt.notes}</p>
                          )}
                        </div>
                        <span className="font-mono text-sm font-semibold text-[#102026] tabular-nums">
                          {formatCurrency(apt.price)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EEF3F1]">
                        {apt.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => updateAppointmentStatus(apt.id, 'confirmed')}
                            className="px-3 py-1.5 min-h-[36px] rounded-lg bg-[#EAF5F2] text-[#00796B] text-xs font-semibold cursor-pointer"
                          >
                            Confirmar
                          </button>
                        )}
                        {apt.status !== 'completed' && apt.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => startConsultation(apt)}
                            className="px-3.5 py-1.5 min-h-[36px] rounded-lg bg-[#00796B] text-white text-xs font-semibold hover:bg-[#006357] cursor-pointer"
                          >
                            Atender y emitir receta
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setChatAppointment({ apt, mode: 'chat' })}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border border-[#DCE7E3] text-xs font-medium text-[#102026] cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-[#00796B]" />
                          Chat
                        </button>
                        {apt.modality === 'video' && (
                          <button
                            type="button"
                            onClick={() => setChatAppointment({ apt, mode: 'video' })}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-[#0284C7] text-white text-xs font-semibold cursor-pointer"
                          >
                            <Video className="w-3.5 h-3.5" />
                            Videoconsulta
                          </button>
                        )}
                        {apt.status !== 'completed' && apt.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => updateAppointmentStatus(apt.id, 'cancelled')}
                            className="ml-auto px-2.5 py-1.5 text-xs text-[#DC2626] hover:bg-[#FEF2F2] rounded-lg cursor-pointer"
                          >
                            Cancelar
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl bg-white border border-[#E2EBE8] p-5 space-y-3">
                <h2 className="font-display text-base font-bold text-[#102026]">Bloquear horario</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    addBlockedSlot(currentVet.id, {
                      date: blockDate,
                      startTime: blockStart,
                      endTime: blockEnd,
                      reason: blockReason.trim() || 'Descanso / no disponible',
                    });
                    setBlockReason('');
                  }}
                  className="space-y-2.5"
                >
                  <input
                    type="date"
                    value={blockDate}
                    onChange={(e) => setBlockDate(e.target.value)}
                    className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE7E3] text-xs tabular-nums"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input type="time" value={blockStart} onChange={(e) => setBlockStart(e.target.value)} className="min-h-[38px] px-2.5 rounded-xl border border-[#DCE7E3] text-xs tabular-nums" />
                    <input type="time" value={blockEnd} onChange={(e) => setBlockEnd(e.target.value)} className="min-h-[38px] px-2.5 rounded-xl border border-[#DCE7E3] text-xs tabular-nums" />
                  </div>
                  <input
                    type="text"
                    value={blockReason}
                    onChange={(e) => setBlockReason(e.target.value)}
                    placeholder="Motivo (ej. Vacaciones, junta)"
                    className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE7E3] text-xs"
                  />
                  <button type="submit" className="w-full min-h-[38px] rounded-xl bg-[#102026] text-white text-xs font-semibold cursor-pointer">
                    Agregar bloqueo
                  </button>
                </form>

                {currentVet.blockedSlots.length > 0 && (
                  <div className="pt-3 border-t border-[#EEF3F1] space-y-2">
                    {currentVet.blockedSlots.map((b) => (
                      <div key={b.id} className="flex items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="font-medium text-[#102026] tabular-nums">
                            {formatShortDate(b.date)} · {b.startTime}–{b.endTime}
                          </p>
                          <p className="text-[#52676F]">{b.reason}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeBlockedSlot(currentVet.id, b.id)}
                          className="text-[#60757D] hover:text-[#DC2626] cursor-pointer"
                          aria-label="Eliminar bloqueo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-white border border-[#E2EBE8] p-5 space-y-2">
                <h3 className="font-display text-sm font-bold text-[#102026]">Horario semanal</h3>
                <div className="divide-y divide-[#EEF3F1] text-xs">
                  {currentVet.schedule.map((s) => (
                    <div key={s.day} className="py-1.5 flex items-center justify-between">
                      <span className="font-medium text-[#102026]">{s.day}</span>
                      <span className="tabular-nums text-[#52676F]">
                        {s.active ? `${s.start} – ${s.end}` : 'Cerrado'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'records' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#102026]">
              Expediente clínico y recetas
            </h1>
            <p className="mt-1 text-sm text-[#52676F]">
              Consulta diagnósticos emitidos, actualiza vacunas desde la atención y descarga recetas en PDF.
            </p>
          </div>

          {vetRecords.length === 0 ? (
            <EmptyState
              icon={<FileText className="w-8 h-8" />}
              title="Sin expedientes clínicos"
              description="Al pulsar «Atender y emitir receta» en una cita de tu agenda, se generará el expediente y la receta digital PDF."
              actionLabel="Ir a agenda"
              onAction={() => setActiveTab('agenda')}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {vetRecords.map((rec) => (
                <div key={rec.id} className="rounded-2xl bg-white border border-[#E2EBE8] p-5 space-y-2.5">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#102026]">
                        {rec.petName}
                      </h3>
                      <p className="text-xs text-[#52676F] tabular-nums">
                        {formatShortDate(rec.date)} · {rec.weightKg} kg
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOpenPrescription(rec)}
                      className="px-3 py-1.5 rounded-lg bg-[#00796B] text-white text-xs font-semibold cursor-pointer"
                    >
                      Receta PDF
                    </button>
                  </div>
                  <p className="text-sm text-[#3B5158]">{rec.diagnosis}</p>
                  <p className="text-xs text-[#52676F]">{rec.symptoms}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'reviews' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#102026]">
              Reseñas y reputación
            </h1>
            <p className="mt-1 text-sm text-[#52676F]">
              Responde a tus pacientes y revisa el rendimiento de tu perfil dentro del portal.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white border border-[#E2EBE8] p-5">
              <p className="text-xs text-[#52676F]">Visitas al perfil</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#102026] tabular-nums">
                {currentVet.profileViews}
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-[#E2EBE8] p-5">
              <p className="text-xs text-[#52676F]">Clics de contacto</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#102026] tabular-nums">
                {currentVet.profileClicks}
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-[#E2EBE8] p-5">
              <p className="text-xs text-[#52676F]">Citas concretadas</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#00796B] tabular-nums">
                {vetAppointments.filter((a) => a.status === 'completed').length}
              </p>
            </div>
          </div>

          {vetReviews.length === 0 ? (
            <EmptyState
              icon={<Star className="w-8 h-8" />}
              title="Aún sin reseñas"
              description="Cuando los dueños califiquen tus consultas completadas, podrás responderles aquí."
            />
          ) : (
            <div className="space-y-4">
              {vetReviews.map((rev) => (
                <div key={rev.id} className="rounded-2xl bg-white border border-[#E2EBE8] p-5 space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-[#102026]">
                      {rev.ownerName} · Mascota: {rev.petName}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-[#D97706] font-semibold">
                      {rev.rating}/5 ★
                    </span>
                  </div>
                  <p className="text-sm text-[#3B5158]">{rev.comment}</p>
                  {rev.vetReply ? (
                    <div className="rounded-xl bg-[#F6F9F8] p-3 text-xs text-[#00796B]">
                      <strong>Tu respuesta ({formatShortDate(rev.vetReplyDate || '')}):</strong> {rev.vetReply}
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={replyDrafts[rev.id] || ''}
                        onChange={(e) => setReplyDrafts((d) => ({ ...d, [rev.id]: e.target.value }))}
                        placeholder="Escribe una respuesta profesional..."
                        className="flex-1 min-h-[38px] px-3 rounded-xl border border-[#DCE7E3] text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const txt = (replyDrafts[rev.id] || '').trim();
                          if (!txt) return;
                          replyToReview(rev.id, txt);
                          setReplyDrafts((d) => ({ ...d, [rev.id]: '' }));
                        }}
                        className="px-3.5 py-1.5 min-h-[38px] rounded-xl bg-[#00796B] text-white text-xs font-semibold cursor-pointer"
                      >
                        Responder
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'profile' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#102026]">Perfil profesional</h1>
            <p className="mt-1 text-sm text-[#52676F]">
              Mantén actualizada tu biografía, servicios, precios, ubicación y métodos de pago aceptados.
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-[#E2EBE8] p-5 sm:p-6 space-y-5">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#52676F]">Biografía profesional</label>
              <textarea
                rows={3}
                value={bioDraft}
                onChange={(e) => setBioDraft(e.target.value)}
                className="w-full p-3 rounded-xl border border-[#DCE7E3] text-sm"
              />
              <button
                type="button"
                onClick={() => updateVetProfile(currentVet.id, { bio: bioDraft })}
                className="px-4 py-2 min-h-[38px] rounded-xl bg-[#00796B] text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                Guardar biografía
              </button>
            </div>

            <div className="pt-4 border-t border-[#EEF3F1] space-y-3">
              <h2 className="font-display text-base font-bold text-[#102026]">Servicios y precios</h2>
              <div className="divide-y divide-[#EEF3F1]">
                {currentVet.services.map((srv) => (
                  <div key={srv.id} className="py-2.5 flex items-center justify-between text-sm">
                    <div>
                      <p className="font-medium text-[#102026]">{srv.name}</p>
                      <p className="text-xs text-[#52676F] tabular-nums">
                        {srv.durationMin} min · {srv.modality.map((m) => MODALITY_LABELS[m]).join(', ')}
                      </p>
                    </div>
                    <span className="font-mono font-semibold text-[#102026] tabular-nums">
                      {formatCurrency(srv.price)}
                    </span>
                  </div>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!srvName.trim()) return;
                  updateVetProfile(currentVet.id, {
                    services: [
                      ...currentVet.services,
                      {
                        id: `srv-${Date.now()}`,
                        name: srvName.trim(),
                        price: Math.max(0, Number(srvPrice) || 500),
                        durationMin: 30,
                        modality: ['clinic', 'video'],
                      },
                    ],
                  });
                  setSrvName('');
                }}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2"
              >
                <input
                  value={srvName}
                  onChange={(e) => setSrvName(e.target.value)}
                  placeholder="Nuevo servicio (ej. Ultrasonido)"
                  className="sm:col-span-6 min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm"
                />
                <input
                  type="number"
                  value={srvPrice}
                  onChange={(e) => setSrvPrice(e.target.value)}
                  placeholder="Precio"
                  className="sm:col-span-3 min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm tabular-nums"
                />
                <button
                  type="submit"
                  className="sm:col-span-3 inline-flex items-center justify-center gap-1 min-h-[40px] rounded-xl bg-[#102026] text-white text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Agregar
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'billing' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#102026]">
              Control de pagos y suscripción
            </h1>
            <p className="mt-1 text-sm text-[#52676F]">
              Consulta tu plan activo en Pet Doctor, cobros recibidos y comprobantes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {state.plans.map((plan) => {
              const active = currentVet.planId === plan.id;
              return (
                <div
                  key={plan.id}
                  className={`rounded-2xl bg-white border p-5 flex flex-col justify-between gap-4 ${
                    active ? 'border-[#00796B]' : 'border-[#E2EBE8]'
                  }`}
                >
                  <div>
                    <p className="text-xs font-semibold text-[#00796B]">
                      {active ? 'Plan actual' : plan.audience}
                    </p>
                    <h3 className="font-display text-lg font-bold text-[#102026] mt-0.5">{plan.name}</h3>
                    <p className="font-display text-2xl font-bold text-[#102026] mt-2 tabular-nums">
                      {formatCurrency(plan.monthlyPrice)}
                      <span className="text-xs font-normal text-[#52676F]"> / mes</span>
                    </p>
                    <p className="text-xs text-[#52676F] mt-1 tabular-nums">
                      Comisión por cita: {plan.commissionPct}%
                    </p>
                  </div>
                  {!active && (
                    <button
                      type="button"
                      onClick={() => changeVetPlan(currentVet.id, plan.id)}
                      className="w-full py-2 min-h-[38px] rounded-xl bg-[#00796B] text-white text-xs font-semibold cursor-pointer"
                    >
                      Cambiar a este plan
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl bg-white border border-[#E2EBE8] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2EBE8] flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#102026]">Historial de cobros y comprobantes</h2>
              <button
                type="button"
                onClick={() => window.print()}
                className="text-xs font-semibold text-[#00796B] hover:underline cursor-pointer"
              >
                Imprimir resumen
              </button>
            </div>
            {vetInvoices.length === 0 ? (
              <p className="p-6 text-sm text-[#52676F] text-center">Sin movimientos registrados.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#EEF3F1] text-xs text-[#52676F]">
                      <th className="py-3 px-5 font-medium">Fecha</th>
                      <th className="py-3 px-4 font-medium">Concepto</th>
                      <th className="py-3 px-4 font-medium">Estado</th>
                      <th className="py-3 px-5 font-medium text-right">Monto</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vetInvoices.map((inv) => (
                      <tr key={inv.id} className="border-b border-[#EEF3F1] last:border-b-0">
                        <td className="py-3 px-5 text-xs tabular-nums text-[#52676F]">{formatShortDate(inv.date)}</td>
                        <td className="py-3 px-4 text-[#102026]">{inv.concept}</td>
                        <td className={`py-3 px-4 text-xs font-semibold ${inv.status === 'paid' ? 'text-[#15803D]' : 'text-[#B45309]'}`}>
                          {inv.status === 'paid' ? 'Pagado' : 'Pendiente'}
                        </td>
                        <td className="py-3 px-5 text-right font-mono tabular-nums font-medium">
                          {formatCurrency(inv.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Consultation & Digital Prescription Modal */}
      {consultingApt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102026]/50 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
          onClick={() => setConsultingApt(null)}
        >
          <form
            onSubmit={handleSaveConsultation}
            className="w-full max-w-2xl rounded-2xl bg-white p-5 sm:p-6 shadow-xl border border-[#E2EBE8] space-y-4 my-auto max-h-[92dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-[#102026]">
                  Consulta clínica — {consultingApt.petName}
                </h3>
                <p className="text-xs text-[#52676F]">Dueño: {consultingApt.ownerName}</p>
              </div>
              <button type="button" onClick={() => setConsultingApt(null)} className="text-[#52676F] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-[#52676F] mb-1">Peso actual (kg)</label>
                <input required type="number" step="0.1" value={recWeight} onChange={(e) => setRecWeight(e.target.value)} className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE7E3] text-sm tabular-nums" />
              </div>
              <div>
                <label className="block text-xs text-[#52676F] mb-1">Temperatura (°C)</label>
                <input type="number" step="0.1" value={recTemp} onChange={(e) => setRecTemp(e.target.value)} className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE7E3] text-sm tabular-nums" />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-xs text-[#52676F] mb-1">Próxima revisión</label>
                <input type="date" value={recFollowUp} onChange={(e) => setRecFollowUp(e.target.value)} className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE7E3] text-sm tabular-nums" />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#52676F] mb-1">Síntomas / motivo</label>
              <input value={recSymptoms} onChange={(e) => setRecSymptoms(e.target.value)} className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
            </div>

            <div>
              <label className="block text-xs text-[#52676F] mb-1">Diagnóstico clínico</label>
              <textarea required rows={2} value={recDiagnosis} onChange={(e) => setRecDiagnosis(e.target.value)} placeholder="Describe el diagnóstico y estado general..." className="w-full p-3 rounded-xl border border-[#DCE7E3] text-sm" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#EEF3F1]">
              <div>
                <label className="block text-xs text-[#52676F] mb-1">Vacuna aplicada (opcional)</label>
                <input value={recVaccine} onChange={(e) => setRecVaccine(e.target.value)} placeholder="Ej. Bordetella" className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
              </div>
              <div>
                <label className="block text-xs text-[#52676F] mb-1">Próximo refuerzo</label>
                <input type="date" value={recVaccineNext} onChange={(e) => setRecVaccineNext(e.target.value)} className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE7E3] text-sm tabular-nums" />
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#EEF3F1]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#102026]">Receta médica</span>
                <button
                  type="button"
                  onClick={() =>
                    setMedList((l) => [...l, { medication: '', dose: '', frequency: '', duration: '' }])
                  }
                  className="text-xs font-semibold text-[#00796B] cursor-pointer"
                >
                  + Agregar medicamento
                </button>
              </div>
              {medList.map((m, idx) => (
                <div key={idx} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <input
                    placeholder="Medicamento"
                    value={m.medication}
                    onChange={(e) =>
                      setMedList((l) => l.map((it, i) => (i === idx ? { ...it, medication: e.target.value } : it)))
                    }
                    className="min-h-[36px] px-2.5 rounded-lg border border-[#DCE7E3] text-xs"
                  />
                  <input
                    placeholder="Dosis"
                    value={m.dose}
                    onChange={(e) =>
                      setMedList((l) => l.map((it, i) => (i === idx ? { ...it, dose: e.target.value } : it)))
                    }
                    className="min-h-[36px] px-2.5 rounded-lg border border-[#DCE7E3] text-xs"
                  />
                  <input
                    placeholder="Frecuencia"
                    value={m.frequency}
                    onChange={(e) =>
                      setMedList((l) => l.map((it, i) => (i === idx ? { ...it, frequency: e.target.value } : it)))
                    }
                    className="min-h-[36px] px-2.5 rounded-lg border border-[#DCE7E3] text-xs"
                  />
                  <input
                    placeholder="Duración"
                    value={m.duration}
                    onChange={(e) =>
                      setMedList((l) => l.map((it, i) => (i === idx ? { ...it, duration: e.target.value } : it)))
                    }
                    className="min-h-[36px] px-2.5 rounded-lg border border-[#DCE7E3] text-xs"
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs text-[#52676F] mb-1">Indicaciones adicionales</label>
              <input value={recNotes} onChange={(e) => setRecNotes(e.target.value)} className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[#00796B] text-white text-sm font-semibold hover:bg-[#006357] cursor-pointer"
            >
              Guardar expediente y generar receta PDF
            </button>
          </form>
        </div>
      )}

      <PrescriptionModal record={openPrescription} onClose={() => setOpenPrescription(null)} />
      <VideoChatModal
        appointment={chatAppointment?.apt || null}
        senderRole="vet"
        initialMode={chatAppointment?.mode}
        onClose={() => setChatAppointment(null)}
      />
    </AppShell>
  );
}
