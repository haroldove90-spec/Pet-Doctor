import {
  AlertCircle,
  Calendar,
  CreditCard,
  FileText,
  History,
  MessageCircle,
  Pencil,
  Plus,
  Printer,
  Star,
  Syringe,
  Trash2,
  Upload,
  UserRound,
  Video,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AppShell, type NavItem } from '../components/AppShell';
import { EmptyState } from '../components/EmptyState';
import {
  formatCurrency,
  formatShortDate,
  getAvailableTimeSlots,
  MODALITY_LABELS,
  readFileAsDataUrl,
  STATUS_LABELS,
  todayISO,
  VERIFICATION_LABELS,
} from '../components/labels';
import { PetDoctorLogo } from '../components/PetDoctorLogo';
import { PrescriptionModal } from '../components/PrescriptionModal';
import { SafeImage } from '../components/SafeImage';
import { VideoChatModal } from '../components/VideoChatModal';
import { usePetDoctor } from '../store/PetDoctorContext';
import type { Appointment, AppointmentStatus, Invoice, MedicalRecord, Modality, PrescriptionItem, WeeklySchedule } from '../types';

interface VetDashboardProps {
  onLogout: () => void;
}

const ALL_PAYMENT_METHODS = ['Efectivo', 'Tarjeta', 'Transferencia', 'Pago en línea'];

export function VetDashboard({ onLogout }: VetDashboardProps) {
  const {
    state,
    setActiveVetId,
    setVetVerification,
    updateAppointmentStatus,
    rescheduleAppointment,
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

  // Reschedule modal
  const [rescheduleApt, setRescheduleApt] = useState<Appointment | null>(null);
  const [resDate, setResDate] = useState(todayISO());
  const [resTime, setResTime] = useState('');
  const [resError, setResError] = useState('');

  // Pet history modal
  const [historyPetId, setHistoryPetId] = useState<string | null>(null);

  // Clinical consultation modal
  const [consultingApt, setConsultingApt] = useState<Appointment | null>(null);
  const [consultingPrevStatus, setConsultingPrevStatus] = useState<AppointmentStatus | null>(null);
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
  const [openInvoice, setOpenInvoice] = useState<Invoice | null>(null);
  const [chatAppointment, setChatAppointment] = useState<{ apt: Appointment; mode: 'chat' | 'video' } | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Register new vet form (when empty)
  const [newVetName, setNewVetName] = useState('');
  const [newVetClinic, setNewVetClinic] = useState('');
  const [newVetLicense, setNewVetLicense] = useState('');
  const [newVetZone, setNewVetZone] = useState('');
  const [newVetPrice, setNewVetPrice] = useState('650');

  // Active vet
  const currentVet =
    state.vets.find((v) => v.id === state.activeVetId) || state.vets[0] || null;

  // Profile editor drafts synced with currentVet
  const [bioDraft, setBioDraft] = useState('');
  const [clinicNameDraft, setClinicNameDraft] = useState('');
  const [licenseDraft, setLicenseDraft] = useState('');
  const [addressDraft, setAddressDraft] = useState('');
  const [zoneDraft, setZoneDraft] = useState('');
  const [phoneDraft, setPhoneDraft] = useState('');
  const [is24HDraft, setIs24HDraft] = useState(false);
  const [durationDraft, setDurationDraft] = useState('30');
  const [specsDraft, setSpecsDraft] = useState<string[]>([]);
  const [paymentsDraft, setPaymentsDraft] = useState<string[]>([]);
  const [scheduleDraft, setScheduleDraft] = useState<WeeklySchedule[]>([]);

  // Service add/edit
  const [srvName, setSrvName] = useState('');
  const [srvPrice, setSrvPrice] = useState('600');
  const [srvDuration, setSrvDuration] = useState('30');
  const [srvModalities, setSrvModalities] = useState<Modality[]>(['clinic', 'video']);
  const [srvError, setSrvError] = useState('');
  const [editingSrvId, setEditingSrvId] = useState<string | null>(null);

  useEffect(() => {
    if (!currentVet) return;
    setBioDraft(currentVet.bio);
    setClinicNameDraft(currentVet.clinicName);
    setLicenseDraft(currentVet.licenseNumber);
    setAddressDraft(currentVet.address);
    setZoneDraft(currentVet.zone);
    setPhoneDraft(currentVet.emergencyPhone);
    setIs24HDraft(currentVet.is24Hours);
    setDurationDraft(String(currentVet.consultationDurationMin || 30));
    setSpecsDraft(currentVet.specialties);
    setPaymentsDraft(currentVet.paymentMethods);
    setScheduleDraft(currentVet.schedule);
  }, [currentVet?.id, currentVet?.verificationStatus]);

  const vetAppointments = currentVet
    ? state.appointments.filter((a) => a.vetId === currentVet.id)
    : [];
  const vetReviews = currentVet
    ? state.reviews.filter((r) => r.vetId === currentVet.id && r.status !== 'hidden')
    : [];
  const vetRecords = currentVet
    ? state.medicalRecords.filter((r) => r.vetId === currentVet.id)
    : [];
  const vetInvoices = currentVet
    ? state.invoices.filter((i) => i.vetId === currentVet.id)
    : [];

  const rescheduleSlots = useMemo(() => {
    if (!rescheduleApt || !currentVet) return [];
    return getAvailableTimeSlots(
      currentVet,
      state.appointments,
      resDate,
      rescheduleApt.durationMin || 30,
      rescheduleApt.id
    );
  }, [rescheduleApt, currentVet, state.appointments, resDate]);

  const chatThreads = useMemo(() => {
    if (!currentVet) return [];
    const aptIdsWithMsgs = new Set(
      state.messages.filter((m) => m.vetId === currentVet.id).map((m) => m.appointmentId)
    );
    return vetAppointments.filter((a) => aptIdsWithMsgs.has(a.id) || a.modality === 'video');
  }, [currentVet, state.messages, vetAppointments]);

  const navItems: NavItem[] = [
    {
      id: 'agenda',
      label: 'Agenda y citas',
      shortLabel: 'Agenda',
      icon: Calendar,
      badge: vetAppointments.filter((a) => a.status === 'pending' || a.status === 'checked_in').length,
    },
    { id: 'records', label: 'Expediente y recetas', shortLabel: 'Expediente', icon: FileText },
    { id: 'messages', label: 'Mensajes y video', shortLabel: 'Mensajes', icon: MessageCircle, badge: chatThreads.length },
    { id: 'reviews', label: 'Reseñas y reputación', shortLabel: 'Reseñas', icon: Star },
    { id: 'profile', label: 'Perfil profesional', shortLabel: 'Perfil', icon: UserRound },
    { id: 'billing', label: 'Pagos y plan', shortLabel: 'Plan', icon: CreditCard },
  ];

  const startConsultation = (apt: Appointment) => {
    const pet = state.pets.find((p) => p.id === apt.petId);
    setConsultingPrevStatus(apt.status);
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

  const closeConsultationModal = () => {
    if (consultingApt && consultingPrevStatus && consultingPrevStatus !== 'in_progress') {
      updateAppointmentStatus(consultingApt.id, consultingPrevStatus);
    }
    setConsultingApt(null);
    setConsultingPrevStatus(null);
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
          },
        ]
      : undefined;

    const savedRecord = addMedicalRecord(
      {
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
      },
      newVacs
    );

    // Uses the exact saved folio ID instead of a fake temporary ID
    setOpenPrescription(savedRecord);
    setConsultingApt(null);
    setConsultingPrevStatus(null);
  };

  const handleSaveFullProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentVet) return;
    const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const todayName = dayNames[new Date().getDay()];
    const todayEntry = scheduleDraft.find((d) => d.day === todayName);
    updateVetProfile(currentVet.id, {
      bio: bioDraft.trim(),
      clinicName: clinicNameDraft.trim() || currentVet.clinicName,
      licenseNumber: licenseDraft.trim() || currentVet.licenseNumber,
      address: addressDraft.trim(),
      zone: zoneDraft.trim(),
      emergencyPhone: phoneDraft.trim(),
      whatsapp: phoneDraft.trim(),
      is24Hours: is24HDraft,
      availableToday: todayEntry ? todayEntry.active : currentVet.availableToday,
      consultationDurationMin: Math.max(15, Math.min(90, Number(durationDraft) || 30)),
      specialties: specsDraft,
      paymentMethods: paymentsDraft,
      schedule: scheduleDraft,
    });
  };

  const handlePhotoUpload = async (
    target: 'photoUrl' | 'clinicPhotoUrl',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !currentVet) return;
    const dataUrl = await readFileAsDataUrl(file);
    updateVetProfile(currentVet.id, { [target]: dataUrl });
  };

  const handleSaveService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentVet || !srvName.trim()) return;
    if (srvModalities.length === 0) {
      setSrvError('Selecciona al menos una modalidad de atención.');
      return;
    }
    setSrvError('');
    if (editingSrvId) {
      updateVetProfile(currentVet.id, {
        services: currentVet.services.map((s) =>
          s.id === editingSrvId
            ? {
                ...s,
                name: srvName.trim(),
                price: Math.max(0, Number(srvPrice) || 500),
                durationMin: Math.max(15, Number(srvDuration) || 30),
                modality: srvModalities,
              }
            : s
        ),
      });
      setEditingSrvId(null);
    } else {
      updateVetProfile(currentVet.id, {
        services: [
          ...currentVet.services,
          {
            id: `srv-${Date.now()}`,
            name: srvName.trim(),
            price: Math.max(0, Number(srvPrice) || 500),
            durationMin: Math.max(15, Number(srvDuration) || 30),
            modality: srvModalities,
          },
        ],
      });
    }
    setSrvName('');
    setSrvPrice('600');
    setSrvDuration('30');
    setSrvModalities(['clinic', 'video']);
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
  const viewedPet = historyPetId ? state.pets.find((p) => p.id === historyPetId) : null;
  const viewedPetRecords = viewedPet
    ? state.medicalRecords.filter((r) => r.petId === viewedPet.id)
    : [];

  return (
    <AppShell
      role="vet"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onLogout={onLogout}
    >
      {/* Rejection / Observations Alert Banner */}
      {currentVet.verificationStatus === 'rejected' && (
        <div className="mb-5 rounded-xl bg-[#FEF2F2] border border-[#F5C6C6] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-[#DC2626]">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Tu perfil requiere correcciones antes de publicarse</p>
              <p className="text-xs mt-0.5">
                {currentVet.rejectionReason || 'Revisa tus datos profesionales y cédula.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setVetVerification(currentVet.id, 'pending')}
            className="px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            Reenviar a validación
          </button>
        </div>
      )}

      {/* Active vet switcher */}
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
            onChange={(e) => setActiveVetId(e.target.value)}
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
              Confirma, reagenda o atiende consultas clínicas y bloquea descansos o vacaciones.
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
                  const hasPetProfile = state.pets.some((p) => p.id === apt.petId);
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
                        {hasPetProfile && (
                          <button
                            type="button"
                            onClick={() => setHistoryPetId(apt.petId)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border border-[#DCE7E3] text-xs font-medium text-[#102026] cursor-pointer"
                          >
                            <History className="w-3.5 h-3.5 text-[#00796B]" />
                            Historial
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
                            className="px-3 py-1.5 min-h-[36px] rounded-lg border border-[#DCE7E3] text-xs font-medium text-[#3B5158] cursor-pointer"
                          >
                            Reagendar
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
                            Video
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
                  <input type="date" value={blockDate} onChange={(e) => setBlockDate(e.target.value)} className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE7E3] text-xs tabular-nums" />
                  <div className="grid grid-cols-2 gap-2">
                    <input type="time" value={blockStart} onChange={(e) => setBlockStart(e.target.value)} className="min-h-[38px] px-2.5 rounded-xl border border-[#DCE7E3] text-xs tabular-nums" />
                    <input type="time" value={blockEnd} onChange={(e) => setBlockEnd(e.target.value)} className="min-h-[38px] px-2.5 rounded-xl border border-[#DCE7E3] text-xs tabular-nums" />
                  </div>
                  <input type="text" value={blockReason} onChange={(e) => setBlockReason(e.target.value)} placeholder="Motivo (ej. Vacaciones, junta)" className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE7E3] text-xs" />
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
              Consulta diagnósticos emitidos, folios reales y cartillas de vacunación de tus pacientes.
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
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#102026]">
                        {rec.petName}
                      </h3>
                      <p className="text-xs text-[#52676F] tabular-nums">
                        {formatShortDate(rec.date)} · {rec.weightKg} kg · <span className="font-mono">{rec.id}</span>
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

      {activeTab === 'messages' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#102026]">
              Mensajes y videoconsultas
            </h1>
            <p className="mt-1 text-sm text-[#52676F]">
              Seguimiento directo con los dueños de mascota sobre dudas post-consulta o citas en línea.
            </p>
          </div>

          {chatThreads.length === 0 ? (
            <EmptyState
              icon={<MessageCircle className="w-8 h-8" />}
              title="Bandeja sin conversaciones"
              description="Cuando tengas videoconsultas o mensajes de seguimiento de dueños, aparecerán aquí."
            />
          ) : (
            <div className="rounded-2xl bg-white border border-[#E2EBE8] divide-y divide-[#EEF3F1]">
              {chatThreads.map((apt) => {
                const msgs = state.messages.filter((m) => m.appointmentId === apt.id);
                const last = msgs[msgs.length - 1];
                return (
                  <div key={apt.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display text-sm sm:text-base font-bold text-[#102026]">
                        {apt.ownerName} · {apt.petName}
                      </p>
                      <p className="text-xs text-[#52676F] truncate">
                        {last ? `${last.senderName}: ${last.text}` : `${apt.serviceName} · ${formatShortDate(apt.date)} ${apt.time}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setChatAppointment({ apt, mode: 'chat' })}
                        className="px-3 py-1.5 min-h-[36px] rounded-lg border border-[#DCE7E3] text-xs font-medium text-[#102026] cursor-pointer"
                      >
                        Abrir chat
                      </button>
                      {apt.modality === 'video' && (
                        <button
                          type="button"
                          onClick={() => setChatAppointment({ apt, mode: 'video' })}
                          className="px-3 py-1.5 min-h-[36px] rounded-lg bg-[#0284C7] text-white text-xs font-semibold cursor-pointer"
                        >
                          Videoconsulta
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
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
              <p className="text-xs text-[#52676F]">Calificación promedio</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#00796B] tabular-nums">
                {currentVet.rating.toFixed(1)}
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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#102026]">Perfil profesional</h1>
              <p className="mt-1 text-sm text-[#52676F]">
                Configura clínica, cédula, fotos, especialidades, horarios, métodos de pago y servicios.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('billing')}
              className="lg:hidden px-3.5 py-2 rounded-xl border border-[#DCE7E3] text-xs font-semibold text-[#00796B] cursor-pointer"
            >
              Ver pagos y plan
            </button>
          </div>

          <form
            onSubmit={handleSaveFullProfile}
            className="rounded-2xl bg-white border border-[#E2EBE8] p-5 sm:p-6 space-y-5"
          >
            {/* Photos */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-[#EEF3F1]">
              <div className="flex items-center gap-4">
                <SafeImage src={currentVet.photoUrl} alt={currentVet.name} kind="vet" className="w-16 h-16 rounded-2xl shrink-0" />
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[#DCE7E3] text-xs font-medium text-[#102026] hover:bg-[#F6F9F8] cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#00796B]" />
                  <span>Foto del médico</span>
                  <input type="file" accept="image/*" onChange={(e) => handlePhotoUpload('photoUrl', e)} className="hidden" />
                </label>
              </div>
              <div className="flex items-center gap-4">
                <SafeImage src={currentVet.clinicPhotoUrl} alt={currentVet.clinicName} kind="clinic" className="w-24 h-16 rounded-xl shrink-0" />
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[#DCE7E3] text-xs font-medium text-[#102026] hover:bg-[#F6F9F8] cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#00796B]" />
                  <span>Foto consultorio</span>
                  <input type="file" accept="image/*" onChange={(e) => handlePhotoUpload('clinicPhotoUrl', e)} className="hidden" />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#52676F] mb-1">Clínica / Consultorio</label>
                <input value={clinicNameDraft} onChange={(e) => setClinicNameDraft(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52676F] mb-1">Cédula profesional</label>
                <input value={licenseDraft} onChange={(e) => setLicenseDraft(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52676F] mb-1">Dirección completa</label>
                <input value={addressDraft} onChange={(e) => setAddressDraft(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52676F] mb-1">Colonia / Zona</label>
                <input value={zoneDraft} onChange={(e) => setZoneDraft(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52676F] mb-1">Teléfono / WhatsApp urgencias</label>
                <input value={phoneDraft} onChange={(e) => setPhoneDraft(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm tabular-nums" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#52676F] mb-1">Duración estándar de consulta (min)</label>
                <input type="number" min={15} max={90} value={durationDraft} onChange={(e) => setDurationDraft(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm tabular-nums" />
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-sm text-[#102026] cursor-pointer">
              <input type="checkbox" checked={is24HDraft} onChange={(e) => setIs24HDraft(e.target.checked)} className="accent-[#DC2626] w-4 h-4" />
              <span>Esta clínica ofrece atención de urgencias 24 horas</span>
            </label>

            <div>
              <label className="block text-xs font-medium text-[#52676F] mb-1">Biografía profesional</label>
              <textarea rows={3} value={bioDraft} onChange={(e) => setBioDraft(e.target.value)} className="w-full p-3 rounded-xl border border-[#DCE7E3] text-sm" />
            </div>

            {/* Specialties */}
            <div>
              <p className="text-xs font-medium text-[#52676F] mb-2">Especialidades que ofreces</p>
              <div className="flex flex-wrap gap-2">
                {state.specialties.map((sp) => {
                  const checked = specsDraft.includes(sp.id);
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() =>
                        setSpecsDraft((prev) =>
                          checked ? prev.filter((id) => id !== sp.id) : [...prev, sp.id]
                        )
                      }
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                        checked
                          ? 'bg-[#EAF5F2] border-[#00796B] text-[#00796B]'
                          : 'border-[#DCE7E3] text-[#52676F]'
                      }`}
                    >
                      {sp.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Payment Methods */}
            <div>
              <p className="text-xs font-medium text-[#52676F] mb-2">Métodos de pago aceptados</p>
              <div className="flex flex-wrap gap-3">
                {ALL_PAYMENT_METHODS.map((pm) => (
                  <label key={pm} className="inline-flex items-center gap-1.5 text-xs text-[#3B5158] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={paymentsDraft.includes(pm)}
                      onChange={(e) =>
                        setPaymentsDraft((prev) =>
                          e.target.checked ? [...prev, pm] : prev.filter((x) => x !== pm)
                        )
                      }
                      className="accent-[#00796B]"
                    />
                    {pm}
                  </label>
                ))}
              </div>
            </div>

            {/* Weekly schedule editor */}
            <div className="pt-3 border-t border-[#EEF3F1] space-y-2.5">
              <p className="text-xs font-semibold text-[#102026]">Horario semanal de atención</p>
              <div className="space-y-2">
                {scheduleDraft.map((day, idx) => (
                  <div key={day.day} className="flex flex-wrap items-center gap-3 text-xs">
                    <label className="w-16 inline-flex items-center gap-1.5 font-medium text-[#102026] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={day.active}
                        onChange={(e) =>
                          setScheduleDraft((list) =>
                            list.map((d, i) => (i === idx ? { ...d, active: e.target.checked } : d))
                          )
                        }
                        className="accent-[#00796B]"
                      />
                      {day.day}
                    </label>
                    <input
                      type="time"
                      disabled={!day.active}
                      value={day.start}
                      onChange={(e) =>
                        setScheduleDraft((list) =>
                          list.map((d, i) => (i === idx ? { ...d, start: e.target.value } : d))
                        )
                      }
                      className="min-h-[34px] px-2 rounded-lg border border-[#DCE7E3] tabular-nums disabled:opacity-40"
                    />
                    <span className="text-[#60757D]">a</span>
                    <input
                      type="time"
                      disabled={!day.active}
                      value={day.end}
                      onChange={(e) =>
                        setScheduleDraft((list) =>
                          list.map((d, i) => (i === idx ? { ...d, end: e.target.value } : d))
                        )
                      }
                      className="min-h-[34px] px-2 rounded-lg border border-[#DCE7E3] tabular-nums disabled:opacity-40"
                    />
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 min-h-[42px] rounded-xl bg-[#00796B] text-white text-sm font-semibold hover:bg-[#006357] cursor-pointer"
            >
              Guardar perfil completo
            </button>
          </form>

          {/* Services Manager */}
          <div className="rounded-2xl bg-white border border-[#E2EBE8] p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-[#102026]">Servicios y precios</h2>
            <div className="divide-y divide-[#EEF3F1]">
              {currentVet.services.map((srv) => (
                <div key={srv.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div>
                    <p className="font-medium text-[#102026]">{srv.name}</p>
                    <p className="text-xs text-[#52676F] tabular-nums">
                      {srv.durationMin} min · {srv.modality.map((m) => MODALITY_LABELS[m]).join(', ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-semibold text-[#102026] tabular-nums">
                      {formatCurrency(srv.price)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSrvId(srv.id);
                        setSrvName(srv.name);
                        setSrvPrice(String(srv.price));
                        setSrvDuration(String(srv.durationMin));
                        setSrvModalities(srv.modality.length > 0 ? srv.modality : ['clinic']);
                        setSrvError('');
                      }}
                      className="text-[#52676F] hover:text-[#00796B] cursor-pointer"
                      aria-label="Editar servicio"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateVetProfile(currentVet.id, {
                          services: currentVet.services.filter((s) => s.id !== srv.id),
                        })
                      }
                      className="text-[#60757D] hover:text-[#DC2626] cursor-pointer"
                      aria-label="Eliminar servicio"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={handleSaveService} className="space-y-3 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input value={srvName} onChange={(e) => setSrvName(e.target.value)} placeholder="Nombre del servicio" className="sm:col-span-5 min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
                <input type="number" value={srvPrice} onChange={(e) => setSrvPrice(e.target.value)} placeholder="Precio" className="sm:col-span-2 min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm tabular-nums" />
                <input type="number" value={srvDuration} onChange={(e) => setSrvDuration(e.target.value)} placeholder="Min" className="sm:col-span-2 min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm tabular-nums" />
                <div className="sm:col-span-3 flex gap-1.5">
                  <button type="submit" className="flex-1 inline-flex items-center justify-center gap-1 min-h-[40px] rounded-xl bg-[#102026] text-white text-xs sm:text-sm font-semibold cursor-pointer">
                    <Plus className="w-4 h-4" />
                    {editingSrvId ? 'Actualizar' : 'Agregar'}
                  </button>
                  {editingSrvId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSrvId(null);
                        setSrvName('');
                        setSrvPrice('600');
                        setSrvDuration('30');
                        setSrvModalities(['clinic', 'video']);
                        setSrvError('');
                      }}
                      className="px-2.5 min-h-[40px] rounded-xl border border-[#DCE7E3] text-xs text-[#52676F] cursor-pointer"
                      aria-label="Cancelar edición"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#3B5158]">
                <span className="font-medium text-[#52676F]">Modalidades:</span>
                {(['clinic', 'video', 'home'] as const).map((mod) => (
                  <label key={mod} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={srvModalities.includes(mod)}
                      onChange={(e) =>
                        setSrvModalities((prev) =>
                          e.target.checked ? [...prev, mod] : prev.filter((m) => m !== mod)
                        )
                      }
                      className="accent-[#00796B]"
                    />
                    <span>{MODALITY_LABELS[mod]}</span>
                  </label>
                ))}
              </div>
              {srvError && <p className="text-xs text-[#DC2626]">{srvError}</p>}
            </form>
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
              Consulta tu plan activo, ingresos mensuales y descarga cada comprobante individual.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {state.plans
              .filter((p) => p.active || p.id === currentVet.planId)
              .map((plan) => {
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
              <h2 className="font-display text-base font-bold text-[#102026]">Cobros y comprobantes</h2>
              <span className="text-xs text-[#52676F] tabular-nums">
                Ingresos acumulados: <strong className="text-[#102026]">{formatCurrency(currentVet.monthlyRevenue)}</strong>
              </span>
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
                      <th className="py-3 px-4 font-medium text-right">Monto</th>
                      <th className="py-3 px-5 font-medium text-right">Comprobante</th>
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
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                          {formatCurrency(inv.amount)}
                        </td>
                        <td className="py-3 px-5 text-right">
                          <button
                            type="button"
                            onClick={() => setOpenInvoice(inv)}
                            className="text-xs font-semibold text-[#00796B] hover:underline cursor-pointer"
                          >
                            Ver / PDF
                          </button>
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

      {/* Pet Clinical History & Vaccine Card Modal */}
      {viewedPet && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102026]/50 backdrop-blur-xs p-4 overflow-y-auto"
          onClick={() => setHistoryPetId(null)}
        >
          <div
            className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl border border-[#E2EBE8] space-y-5 my-auto max-h-[88dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <SafeImage src={viewedPet.photoUrl} alt={viewedPet.name} kind="pet" className="w-14 h-14 rounded-2xl shrink-0" />
                <div>
                  <h3 className="font-display text-lg font-bold text-[#102026]">{viewedPet.name}</h3>
                  <p className="text-xs text-[#52676F]">
                    {viewedPet.species} · {viewedPet.breed} · {viewedPet.ageYears} años · {viewedPet.weightKg} kg
                  </p>
                  <p className="text-xs text-[#B45309]">Alergias: {viewedPet.allergies}</p>
                </div>
              </div>
              <button type="button" onClick={() => setHistoryPetId(null)} className="text-[#52676F] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <h4 className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#102026]">
                <Syringe className="w-3.5 h-3.5 text-[#00796B]" />
                Cartilla de vacunación
              </h4>
              {viewedPet.vaccines.length === 0 ? (
                <p className="text-xs text-[#60757D]">Sin vacunas registradas.</p>
              ) : (
                <div className="divide-y divide-[#EEF3F1] text-xs">
                  {viewedPet.vaccines.map((v) => (
                    <div key={v.id} className="py-2 flex items-center justify-between">
                      <span>{v.name} (Próx: {formatShortDate(v.nextDueDate)})</span>
                      <span className={v.status === 'overdue' ? 'text-[#DC2626] font-semibold' : v.status === 'upcoming' ? 'text-[#B45309] font-semibold' : 'text-[#15803D] font-semibold'}>
                        {v.status === 'overdue' ? 'Vencida' : v.status === 'upcoming' ? 'Próxima' : 'Al día'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-[#102026]">Consultas anteriores</h4>
              {viewedPetRecords.length === 0 ? (
                <p className="text-xs text-[#60757D]">Sin expedientes previos.</p>
              ) : (
                viewedPetRecords.map((rec) => (
                  <div key={rec.id} className="rounded-xl bg-[#F6F9F8] border border-[#E2EBE8] p-3.5 space-y-1 text-xs">
                    <div className="flex justify-between font-semibold text-[#102026]">
                      <span>{formatShortDate(rec.date)} · {rec.vetName}</span>
                      <button type="button" onClick={() => setOpenPrescription(rec)} className="text-[#00796B] underline cursor-pointer">
                        Receta
                      </button>
                    </div>
                    <p className="text-[#3B5158]">{rec.diagnosis}</p>
                  </div>
                ))
              )}
            </div>
          </div>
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
              if (!resTime) return setResError('Selecciona una hora.');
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
                <p className="text-xs text-[#B45309]">Sin horario laboral para esta fecha.</p>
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

      {/* Printable Invoice Receipt Modal */}
      {openInvoice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102026]/50 backdrop-blur-xs p-4"
          onClick={() => setOpenInvoice(null)}
        >
          <div className="w-full max-w-md rounded-2xl bg-white shadow-xl border border-[#E2EBE8] overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="no-print flex items-center justify-between px-5 py-3 border-b border-[#E2EBE8] bg-[#F6F9F8]">
              <span className="text-sm font-semibold text-[#102026]">Comprobante de pago</span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#00796B] text-white text-xs font-semibold cursor-pointer">
                  <Printer className="w-3.5 h-3.5" />
                  PDF
                </button>
                <button type="button" onClick={() => setOpenInvoice(null)} className="text-[#52676F] cursor-pointer"><X className="w-5 h-5" /></button>
              </div>
            </div>
            <div className="print-modal-area p-6 space-y-4">
              <PetDoctorLogo size={28} wordmarkSize="md" />
              <div className="text-xs text-[#52676F] space-y-1 border-t border-[#EEF3F1] pt-3">
                <p><strong className="text-[#102026]">Folio:</strong> <span className="font-mono">{openInvoice.id.toUpperCase()}</span></p>
                <p><strong className="text-[#102026]">Fecha:</strong> {formatShortDate(openInvoice.date)}</p>
                <p><strong className="text-[#102026]">Clínica:</strong> {openInvoice.clinicName}</p>
                <p><strong className="text-[#102026]">Médico:</strong> {openInvoice.vetName}</p>
                <p><strong className="text-[#102026]">Concepto:</strong> {openInvoice.concept}</p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[#E2EBE8]">
                <span className="text-sm font-medium text-[#52676F]">Total</span>
                <span className="font-display text-2xl font-bold text-[#102026] tabular-nums">{formatCurrency(openInvoice.amount)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Consultation & Digital Prescription Modal */}
      {consultingApt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102026]/50 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
          onClick={closeConsultationModal}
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
              <button type="button" onClick={closeConsultationModal} className="text-[#52676F] cursor-pointer" aria-label="Cerrar">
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
                  <input placeholder="Medicamento" value={m.medication} onChange={(e) => setMedList((l) => l.map((it, i) => (i === idx ? { ...it, medication: e.target.value } : it)))} className="min-h-[36px] px-2.5 rounded-lg border border-[#DCE7E3] text-xs" />
                  <input placeholder="Dosis" value={m.dose} onChange={(e) => setMedList((l) => l.map((it, i) => (i === idx ? { ...it, dose: e.target.value } : it)))} className="min-h-[36px] px-2.5 rounded-lg border border-[#DCE7E3] text-xs" />
                  <input placeholder="Frecuencia" value={m.frequency} onChange={(e) => setMedList((l) => l.map((it, i) => (i === idx ? { ...it, frequency: e.target.value } : it)))} className="min-h-[36px] px-2.5 rounded-lg border border-[#DCE7E3] text-xs" />
                  <input placeholder="Duración" value={m.duration} onChange={(e) => setMedList((l) => l.map((it, i) => (i === idx ? { ...it, duration: e.target.value } : it)))} className="min-h-[36px] px-2.5 rounded-lg border border-[#DCE7E3] text-xs" />
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs text-[#52676F] mb-1">Indicaciones adicionales</label>
              <input value={recNotes} onChange={(e) => setRecNotes(e.target.value)} className="w-full min-h-[38px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={closeConsultationModal}
                className="px-4 min-h-[44px] rounded-xl border border-[#DCE7E3] text-sm font-medium text-[#52676F] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-xl bg-[#00796B] text-white text-sm font-semibold hover:bg-[#006357] cursor-pointer"
              >
                Guardar expediente y generar receta PDF
              </button>
            </div>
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
