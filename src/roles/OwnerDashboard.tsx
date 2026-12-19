import {
  AlertCircle,
  Bell,
  Calendar,
  FileText,
  Flag,
  MapPin,
  MessageCircle,
  PawPrint,
  Pencil,
  Phone,
  Plus,
  Search,
  Star,
  Syringe,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { AppShell, type NavItem } from '../components/AppShell';
import { ClinicMap } from '../components/ClinicMap';
import { EmptyState } from '../components/EmptyState';
import {
  formatCurrency,
  formatShortDate,
  getAvailableTimeSlots,
  MODALITY_LABELS,
  PAYMENT_LABELS,
  readFileAsDataUrl,
  STATUS_LABELS,
  todayISO,
} from '../components/labels';
import { PrescriptionModal } from '../components/PrescriptionModal';
import { SafeImage } from '../components/SafeImage';
import { VideoChatModal } from '../components/VideoChatModal';
import { usePetDoctor } from '../store/PetDoctorContext';
import type { Appointment, MedicalRecord, Modality, PaymentMethod, Pet, VetProfile } from '../types';

interface OwnerDashboardProps {
  onLogout: () => void;
}

export function OwnerDashboard({ onLogout }: OwnerDashboardProps) {
  const {
    state,
    addPet,
    updatePet,
    deletePet,
    addVaccineToPet,
    createAppointment,
    updateAppointmentStatus,
    rescheduleAppointment,
    addReview,
    reportReview,
    updateOwnerChannels,
    markReminderRead,
    recordVetView,
    recordVetClick,
  } = usePetDoctor();

  const [activeTab, setActiveTab] = useState('search');
  // Search & filters
  const [query, setQuery] = useState('');
  const [selectedSpec, setSelectedSpec] = useState('all');
  const [onlyEmergency, setOnlyEmergency] = useState(false);
  const [onlyToday, setOnlyToday] = useState(false);
  const [maxPrice, setMaxPrice] = useState(2500);
  const [minRating, setMinRating] = useState(0);
  const [showMap, setShowMap] = useState(false);

  // Vet Profile & Booking Modal
  const [selectedVet, setSelectedVet] = useState<VetProfile | null>(null);
  const [bookingServiceIdx, setBookingServiceIdx] = useState(0);
  const [bookingPetId, setBookingPetId] = useState('');
  const [bookingDate, setBookingDate] = useState(todayISO());
  const [bookingTime, setBookingTime] = useState('');
  const [bookingModality, setBookingModality] = useState<Modality>('clinic');
  const [bookingPayment, setBookingPayment] = useState<PaymentMethod>('online');
  const [bookingNotes, setBookingNotes] = useState('');
  const [bookingError, setBookingError] = useState('');

  // Pet create / edit modal
  const [showPetForm, setShowPetForm] = useState(false);
  const [editingPet, setEditingPet] = useState<Pet | null>(null);
  const [petName, setPetName] = useState('');
  const [petSpecies, setPetSpecies] = useState<Pet['species']>('Perro');
  const [petBreed, setPetBreed] = useState('');
  const [petAge, setPetAge] = useState('1');
  const [petWeight, setPetWeight] = useState('5');
  const [petAllergies, setPetAllergies] = useState('');
  const [petMicrochip, setPetMicrochip] = useState('');
  const [petPhotoUrl, setPetPhotoUrl] = useState('');

  // Quick vaccine modal
  const [vaccinePet, setVaccinePet] = useState<Pet | null>(null);
  const [vacName, setVacName] = useState('');
  const [vacNextDate, setVacNextDate] = useState('');
  const [vacBatch, setVacBatch] = useState('');

  // Reschedule modal
  const [rescheduleApt, setRescheduleApt] = useState<Appointment | null>(null);
  const [resDate, setResDate] = useState(todayISO());
  const [resTime, setResTime] = useState('');
  const [resError, setResError] = useState('');

  // Report review modal
  const [reportingReviewId, setReportingReviewId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');

  // Prescription, Chat/Video, Review modals
  const [openPrescription, setOpenPrescription] = useState<MedicalRecord | null>(null);
  const [chatAppointment, setChatAppointment] = useState<{ apt: Appointment; mode: 'chat' | 'video' } | null>(null);
  const [reviewApt, setReviewApt] = useState<Appointment | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const ownerId = state.activeOwnerId || state.owners[0]?.id || 'owner-1';
  const currentOwner = state.owners.find((o) => o.id === ownerId) || {
    id: ownerId,
    name: 'Dueño de Mascota',
    email: '',
    phone: '',
    city: 'Ciudad de México',
    preferredChannels: { push: true, whatsapp: true, email: true },
    blocked: false,
  };

  const myPets = state.pets.filter((p) => !state.activeOwnerId || p.ownerId === ownerId || state.owners.length === 0);
  const myPetIds = useMemo(() => new Set(myPets.map((p) => p.id)), [myPets]);
  const myAppointments = state.appointments.filter((a) => !state.activeOwnerId || a.ownerId === ownerId || state.owners.length === 0);
  const myRecords = state.medicalRecords.filter((r) => myPetIds.has(r.petId));
  const pendingReviewApts = myAppointments.filter((a) => a.status === 'completed' && !a.hasReview);
  const myReminders = state.reminders.filter((r) => !state.activeOwnerId || r.ownerId === ownerId || state.owners.length === 0);
  const unreadReminders = myReminders.filter((r) => !r.read).length;

  const verifiedVets = useMemo(() => {
    const today = todayISO();
    return state.vets.filter((v) => {
      if (v.verificationStatus !== 'verified') return false;
      if (onlyEmergency && !v.is24Hours) return false;
      if (onlyToday) {
        const hasTodaySlot = getAvailableTimeSlots(
          v,
          state.appointments,
          today,
          v.consultationDurationMin || 30
        ).some((s) => s.available);
        if (!hasTodaySlot) return false;
      }
      if (v.rating < minRating) return false;
      if (selectedSpec !== 'all' && !v.specialties.includes(selectedSpec)) return false;
      const minSrvPrice = v.services.length > 0 ? Math.min(...v.services.map((s) => s.price)) : 0;
      if (minSrvPrice > maxPrice) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        const hay = `${v.name} ${v.clinicName} ${v.zone} ${v.city} ${v.services.map((s) => s.name).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.vets, state.appointments, onlyEmergency, onlyToday, minRating, selectedSpec, maxPrice, query]);

  const bookingSlots = useMemo(() => {
    if (!selectedVet) return [];
    const dur = selectedVet.services[bookingServiceIdx]?.durationMin || selectedVet.consultationDurationMin || 30;
    return getAvailableTimeSlots(selectedVet, state.appointments, bookingDate, dur);
  }, [selectedVet, bookingServiceIdx, bookingDate, state.appointments]);

  const rescheduleSlots = useMemo(() => {
    if (!rescheduleApt) return [];
    const vet = state.vets.find((v) => v.id === rescheduleApt.vetId);
    if (!vet) return [];
    return getAvailableTimeSlots(vet, state.appointments, resDate, rescheduleApt.durationMin || 30, rescheduleApt.id);
  }, [rescheduleApt, resDate, state.vets, state.appointments]);

  const navItems: NavItem[] = [
    { id: 'search', label: 'Buscar veterinarios', shortLabel: 'Buscar', icon: Search },
    { id: 'pets', label: 'Mis mascotas', shortLabel: 'Mascotas', icon: PawPrint },
    { id: 'appointments', label: 'Citas y avisos', shortLabel: 'Citas', icon: Calendar, badge: unreadReminders },
    { id: 'history', label: 'Recetas y reseñas', shortLabel: 'Historial', icon: FileText, badge: pendingReviewApts.length },
  ];

  const openVetProfile = (vet: VetProfile) => {
    const today = todayISO();
    recordVetView(vet.id);
    setSelectedVet(vet);
    setBookingDate(today);
    setBookingServiceIdx(0);
    setBookingPetId(myPets[0]?.id || '');
    setBookingModality(vet.services[0]?.modality[0] || 'clinic');
    const slots = getAvailableTimeSlots(vet, state.appointments, today, vet.services[0]?.durationMin || 30);
    const firstFree = slots.find((s) => s.available)?.time || '';
    setBookingTime(firstFree);
    setBookingError('');
  };

  const handleBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVet) return;
    if (currentOwner.blocked) {
      setBookingError('Tu cuenta está bloqueada temporalmente por administración. No es posible agendar citas.');
      return;
    }
    const pet = myPets.find((p) => p.id === bookingPetId);
    if (!pet) {
      setBookingError('Primero registra y selecciona una mascota.');
      return;
    }
    if (!bookingTime) {
      setBookingError('Selecciona un horario disponible para tu cita.');
      return;
    }
    const srv = selectedVet.services[bookingServiceIdx] || selectedVet.services[0];
    if (!srv) {
      setBookingError('Este especialista no tiene servicios configurados.');
      return;
    }
    const result = createAppointment({
      vetId: selectedVet.id,
      vetName: selectedVet.name,
      clinicId: selectedVet.clinicId,
      clinicName: selectedVet.clinicName,
      petId: pet.id,
      petName: pet.name,
      ownerId: currentOwner.id,
      ownerName: currentOwner.name,
      ownerPhone: currentOwner.phone || 'Sin teléfono',
      serviceName: srv.name,
      price: srv.price,
      date: bookingDate,
      time: bookingTime,
      durationMin: srv.durationMin,
      modality: bookingModality,
      status: 'confirmed',
      paymentMethod: bookingPayment,
      paymentStatus: bookingPayment === 'online' ? 'paid' : 'pending',
      source: 'app',
      notes: bookingNotes.trim(),
      reminderSent: true,
    });
    if (!result.ok) {
      setBookingError(result.error || 'No se pudo agendar la cita.');
      return;
    }
    recordVetClick(selectedVet.id);
    setSelectedVet(null);
    setBookingNotes('');
    setActiveTab('appointments');
  };

  const openCreatePet = () => {
    setEditingPet(null);
    setPetName('');
    setPetSpecies('Perro');
    setPetBreed('');
    setPetAge('1');
    setPetWeight('5');
    setPetAllergies('');
    setPetMicrochip('');
    setPetPhotoUrl('');
    setShowPetForm(true);
  };

  const openEditPet = (pet: Pet) => {
    setEditingPet(pet);
    setPetName(pet.name);
    setPetSpecies(pet.species);
    setPetBreed(pet.breed);
    setPetAge(String(pet.ageYears));
    setPetWeight(String(pet.weightKg));
    setPetAllergies(pet.allergies);
    setPetMicrochip(pet.microchip || '');
    setPetPhotoUrl(pet.photoUrl || '');
    setShowPetForm(true);
  };

  const handleSavePet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!petName.trim()) return;
    if (editingPet) {
      updatePet(editingPet.id, {
        name: petName.trim(),
        species: petSpecies,
        breed: petBreed.trim() || 'Mestizo',
        ageYears: Math.max(0, Number(petAge) || 0),
        weightKg: Math.max(0.1, Number(petWeight) || 1),
        allergies: petAllergies.trim() || 'Ninguna conocida',
        microchip: petMicrochip.trim() || undefined,
        photoUrl: petPhotoUrl,
      });
    } else {
      addPet({
        ownerId: currentOwner.id,
        ownerName: currentOwner.name,
        ownerPhone: currentOwner.phone,
        name: petName.trim(),
        species: petSpecies,
        breed: petBreed.trim() || 'Mestizo',
        ageYears: Math.max(0, Number(petAge) || 0),
        weightKg: Math.max(0.1, Number(petWeight) || 1),
        allergies: petAllergies.trim() || 'Ninguna conocida',
        microchip: petMicrochip.trim() || undefined,
        photoUrl: petPhotoUrl,
        vaccines: [],
      });
    }
    setShowPetForm(false);
    setEditingPet(null);
  };

  const handlePetPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await readFileAsDataUrl(file);
    setPetPhotoUrl(dataUrl);
  };

  const handleAddVaccine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaccinePet || !vacName.trim()) return;
    addVaccineToPet(vaccinePet.id, {
      name: vacName.trim(),
      appliedDate: todayISO(),
      nextDueDate: vacNextDate || todayISO(),
      vetName: 'Registro del propietario',
      batch: vacBatch.trim() || 'S/L',
    });
    setVaccinePet(null);
    setVacName('');
    setVacNextDate('');
    setVacBatch('');
  };

  const handleConfirmReschedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleApt || !resTime) {
      setResError('Selecciona una nueva hora disponible.');
      return;
    }
    const res = rescheduleAppointment(rescheduleApt.id, resDate, resTime);
    if (!res.ok) {
      setResError(res.error || 'No se pudo reagendar.');
      return;
    }
    setRescheduleApt(null);
  };

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewApt || !reviewComment.trim()) return;
    addReview({
      vetId: reviewApt.vetId,
      vetName: reviewApt.vetName,
      appointmentId: reviewApt.id,
      ownerName: currentOwner.name,
      petName: reviewApt.petName,
      rating: reviewRating,
      comment: reviewComment.trim(),
    });
    setReviewApt(null);
    setReviewComment('');
    setReviewRating(5);
  };

  const activeVetLive = selectedVet
    ? state.vets.find((v) => v.id === selectedVet.id) || selectedVet
    : null;

  return (
    <AppShell
      role="owner"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onLogout={onLogout}
    >
      {currentOwner.blocked && (
        <div className="mb-5 rounded-xl bg-[#FEF2F2] border border-[#F5C6C6] px-4 py-3 text-sm text-[#DC2626] flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            Tu cuenta se encuentra temporalmente restringida por administración. No es posible agendar nuevas citas.
          </span>
        </div>
      )}

      {activeTab === 'search' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#102026]">
                Encuentra al veterinario ideal
              </h1>
              <p className="mt-1 text-sm text-[#52676F]">
                Compara perfiles verificados con cédula, precios estimados, horarios y reseñas reales.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setOnlyEmergency((v) => !v);
                setShowMap(true);
              }}
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl font-semibold text-sm transition-colors cursor-pointer shrink-0 ${
                onlyEmergency
                  ? 'bg-[#DC2626] text-white'
                  : 'bg-[#FEF2F2] text-[#DC2626] border border-[#F5C6C6] hover:bg-[#DC2626] hover:text-white'
              }`}
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Urgencias 24 h</span>
            </button>
          </div>

          <div className="rounded-2xl bg-white border border-[#E2EBE8] p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-5 relative">
                <Search className="w-4 h-4 text-[#60757D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar por zona, clínica, veterinario o servicio..."
                  className="w-full min-h-[42px] pl-10 pr-3 rounded-xl border border-[#DCE7E3] text-sm focus:outline-none focus:ring-2 focus:ring-[#00796B]/30 focus:border-[#00796B]"
                />
              </div>
              <div className="md:col-span-3">
                <select
                  value={selectedSpec}
                  onChange={(e) => setSelectedSpec(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7E3] text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#00796B]/30"
                >
                  <option value="all">Todas las especialidades</option>
                  {state.specialties
                    .filter((s) => s.active)
                    .map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.name}
                      </option>
                    ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <select
                  value={minRating}
                  onChange={(e) => setMinRating(Number(e.target.value))}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#DCE7E3] text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#00796B]/30"
                >
                  <option value={0}>Cualquier calificación</option>
                  <option value={4}>4.0+ estrellas</option>
                  <option value={4.5}>4.5+ estrellas</option>
                  <option value={4.8}>4.8+ estrellas</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <button
                  type="button"
                  onClick={() => setShowMap((v) => !v)}
                  className={`w-full inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-xl border text-sm font-medium cursor-pointer transition-colors ${
                    showMap
                      ? 'bg-[#102026] text-white border-[#102026]'
                      : 'border-[#DCE7E3] text-[#102026] hover:bg-[#F6F9F8]'
                  }`}
                >
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span>{showMap ? 'Ocultar mapa' : 'Ver mapa'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EEF3F1] text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOnlyToday((v) => !v)}
                  className={`px-3 py-1.5 rounded-lg border font-medium cursor-pointer ${
                    onlyToday
                      ? 'bg-[#EAF5F2] text-[#00796B] border-[#00796B]'
                      : 'border-[#DCE7E3] text-[#52676F] hover:text-[#102026]'
                  }`}
                >
                  Disponible hoy
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyEmergency((v) => !v)}
                  className={`px-3 py-1.5 rounded-lg border font-medium cursor-pointer ${
                    onlyEmergency
                      ? 'bg-[#FEF2F2] text-[#DC2626] border-[#DC2626]'
                      : 'border-[#DCE7E3] text-[#52676F] hover:text-[#102026]'
                  }`}
                >
                  Abierto 24 horas
                </button>
              </div>
              <label className="flex items-center gap-2 text-[#52676F]">
                <span>Precio máx.:</span>
                <input
                  type="range"
                  min={300}
                  max={2500}
                  step={100}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  className="accent-[#00796B]"
                />
                <span className="font-mono tabular-nums font-semibold text-[#102026]">
                  {formatCurrency(maxPrice)}
                </span>
              </label>
            </div>
          </div>

          {showMap && (
            <ClinicMap
              vets={verifiedVets}
              selectedVetId={selectedVet?.id}
              onSelectVet={openVetProfile}
            />
          )}

          {verifiedVets.length === 0 ? (
            <EmptyState
              icon={<Search className="w-8 h-8" />}
              title="No se encontraron veterinarios con estos filtros"
              description="Ajusta la especialidad, rango de precio o disponibilidad. Si borraste los datos de muestra, primero da de alta y aprueba un veterinario desde los roles correspondientes."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {verifiedVets.map((vet) => {
                const minPrice = vet.services.length > 0 ? Math.min(...vet.services.map((s) => s.price)) : 0;
                const specNames = vet.specialties
                  .map((id) => state.specialties.find((s) => s.id === id)?.name)
                  .filter(Boolean)
                  .slice(0, 3);
                return (
                  <article
                    key={vet.id}
                    className="rounded-2xl bg-white border border-[#E2EBE8] p-5 flex flex-col justify-between gap-4 hover:border-[#B6D5CE] transition-colors"
                  >
                    <div className="flex items-start gap-4">
                      <SafeImage
                        src={vet.photoUrl}
                        alt={vet.name}
                        kind="vet"
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h2 className="font-display text-base sm:text-lg font-bold text-[#102026] truncate">
                              {vet.name}
                            </h2>
                            <p className="text-xs text-[#52676F] truncate">{vet.clinicName}</p>
                          </div>
                          <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#102026] tabular-nums shrink-0">
                            <Star className="w-3.5 h-3.5 fill-[#D97706] text-[#D97706]" />
                            <span>{vet.rating.toFixed(1)}</span>
                            <span className="text-[#60757D] font-normal">({vet.reviewsCount})</span>
                          </div>
                        </div>

                        <p className="text-xs text-[#52676F]">
                          {vet.zone} · <span className="tabular-nums">{vet.distanceKm} km</span> · Céd. verificada
                        </p>

                        <p className="text-xs text-[#3B5158] leading-relaxed">
                          {specNames.join(' · ')}
                        </p>

                        {vet.is24Hours && (
                          <p className="text-xs font-semibold text-[#DC2626]">
                            Urgencias 24 h · Tel. {vet.emergencyPhone}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#EEF3F1] flex items-center justify-between gap-3">
                      <div className="text-xs text-[#52676F]">
                        Desde{' '}
                        <span className="font-display text-base font-bold text-[#102026] tabular-nums">
                          {formatCurrency(minPrice)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openVetProfile(vet)}
                        className="px-4 py-2 min-h-[40px] rounded-xl bg-[#00796B] text-white text-xs sm:text-sm font-semibold hover:bg-[#006357] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Ver perfil y agendar
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'pets' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#102026]">
                Mis mascotas y cartilla digital
              </h1>
              <p className="mt-1 text-sm text-[#52676F]">
                Administra perfiles, foto, microchip, peso, alergias y calendario de vacunas.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreatePet}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#00796B] text-white text-sm font-semibold hover:bg-[#006357] cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              Registrar mascota
            </button>
          </div>

          {myPets.length === 0 ? (
            <EmptyState
              icon={<PawPrint className="w-8 h-8" />}
              title="Aún no tienes mascotas registradas"
              description="Da de alta a tu perro, gato o mascota exótica para agendar citas y llevar su cartilla de vacunación digital."
              actionLabel="Registrar primera mascota"
              onAction={openCreatePet}
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {myPets.map((pet) => (
                <div key={pet.id} className="rounded-2xl bg-white border border-[#E2EBE8] p-5 space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <SafeImage
                        src={pet.photoUrl}
                        alt={pet.name}
                        kind="pet"
                        className="w-16 h-16 rounded-2xl shrink-0"
                      />
                      <div className="min-w-0">
                        <h2 className="font-display text-lg font-bold text-[#102026]">{pet.name}</h2>
                        <p className="text-xs text-[#52676F]">
                          {pet.species} · {pet.breed}
                        </p>
                        <p className="text-xs text-[#3B5158] mt-1 tabular-nums">
                          {pet.ageYears} años · {pet.weightKg} kg
                          {pet.microchip ? ` · Chip ${pet.microchip}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditPet(pet)}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#52676F] hover:text-[#00796B] hover:bg-[#EFFAF8] cursor-pointer"
                        aria-label={`Editar ${pet.name}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePet(pet.id)}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#60757D] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                        aria-label={`Eliminar ${pet.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-[#52676F]">
                    <strong className="text-[#102026]">Alergias / notas:</strong> {pet.allergies}
                  </p>

                  <div className="pt-3 border-t border-[#EEF3F1] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#102026]">
                        <Syringe className="w-3.5 h-3.5 text-[#00796B]" />
                        Cartilla de vacunación
                      </span>
                      <button
                        type="button"
                        onClick={() => setVaccinePet(pet)}
                        className="text-xs font-semibold text-[#00796B] hover:underline cursor-pointer"
                      >
                        + Agregar vacuna
                      </button>
                    </div>

                    {pet.vaccines.length === 0 ? (
                      <p className="text-xs text-[#60757D]">Sin vacunas registradas todavía.</p>
                    ) : (
                      <div className="divide-y divide-[#F0F5F3]">
                        {pet.vaccines.map((vac) => (
                          <div key={vac.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                            <div>
                              <p className="font-medium text-[#102026]">{vac.name}</p>
                              <p className="text-[#60757D] tabular-nums">
                                Aplicada: {formatShortDate(vac.appliedDate)} · Próxima: {formatShortDate(vac.nextDueDate)}
                              </p>
                            </div>
                            <span
                              className={`font-semibold shrink-0 ${
                                vac.status === 'applied'
                                  ? 'text-[#15803D]'
                                  : vac.status === 'upcoming'
                                  ? 'text-[#B45309]'
                                  : 'text-[#DC2626]'
                              }`}
                            >
                              {vac.status === 'applied'
                                ? 'Al día'
                                : vac.status === 'upcoming'
                                ? 'Próxima'
                                : 'Vencida'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'appointments' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#102026]">
              Mis citas y recordatorios
            </h1>
            <p className="mt-1 text-sm text-[#52676F]">
              Reagenda o cancela reservas, inicia chat o videoconsulta y configura tus alertas.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-3">
              {myAppointments.length === 0 ? (
                <EmptyState
                  icon={<Calendar className="w-8 h-8" />}
                  title="Sin citas agendadas"
                  description="Busca un veterinario verificado para reservar tu próxima consulta en clínica, videoconsulta o a domicilio."
                  actionLabel="Buscar veterinarios"
                  onAction={() => setActiveTab('search')}
                />
              ) : (
                myAppointments.map((apt) => {
                  const st = STATUS_LABELS[apt.status];
                  return (
                    <div key={apt.id} className="rounded-2xl bg-white border border-[#E2EBE8] p-5 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display text-base font-bold text-[#102026]">
                              {apt.petName} · {apt.serviceName}
                            </h3>
                            <span className={`text-xs font-semibold ${st.color}`}>{st.label}</span>
                          </div>
                          <p className="text-sm text-[#3B5158] mt-0.5">
                            {apt.vetName} · {apt.clinicName}
                          </p>
                          <p className="text-xs text-[#52676F] mt-1 tabular-nums">
                            {formatShortDate(apt.date)} a las {apt.time} · {MODALITY_LABELS[apt.modality]} ·{' '}
                            {PAYMENT_LABELS[apt.paymentMethod]} ({apt.paymentStatus === 'paid' ? 'Pagado' : 'Por pagar'})
                          </p>
                        </div>
                        <span className="font-display text-base font-bold text-[#102026] tabular-nums">
                          {formatCurrency(apt.price)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EEF3F1]">
                        <button
                          type="button"
                          onClick={() => setChatAppointment({ apt, mode: 'chat' })}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border border-[#DCE7E3] text-xs font-medium text-[#102026] hover:bg-[#F6F9F8] cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-[#00796B]" />
                          Chat
                        </button>
                        {apt.modality === 'video' && apt.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => setChatAppointment({ apt, mode: 'video' })}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-[#0284C7] text-white text-xs font-semibold hover:bg-[#0369A1] cursor-pointer"
                          >
                            <Video className="w-3.5 h-3.5" />
                            Videoconsulta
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
                            className="px-3 py-1.5 min-h-[36px] rounded-lg border border-[#DCE7E3] text-xs font-medium text-[#3B5158] hover:text-[#102026] cursor-pointer"
                          >
                            Reagendar
                          </button>
                        )}
                        {apt.status === 'completed' && !apt.hasReview && (
                          <button
                            type="button"
                            onClick={() => setReviewApt(apt)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-[#00796B] text-white text-xs font-semibold cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5" />
                            Calificar atención
                          </button>
                        )}
                        {apt.status !== 'completed' && apt.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => updateAppointmentStatus(apt.id, 'cancelled')}
                            className="ml-auto px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                          >
                            Cancelar cita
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
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#00796B]" />
                  <h2 className="font-display text-base font-bold text-[#102026]">Recordatorios</h2>
                </div>
                {myReminders.length === 0 ? (
                  <p className="text-xs text-[#52676F]">No tienes alertas pendientes.</p>
                ) : (
                  <div className="divide-y divide-[#EEF3F1]">
                    {myReminders.map((rem) => (
                      <div key={rem.id} className="py-2.5 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className={`text-xs font-semibold ${rem.read ? 'text-[#52676F]' : 'text-[#102026]'}`}>
                            {rem.title}
                          </p>
                          {!rem.read && (
                            <button
                              type="button"
                              onClick={() => markReminderRead(rem.id)}
                              className="text-[11px] text-[#00796B] hover:underline shrink-0 cursor-pointer"
                            >
                              Leído
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-[#52676F]">{rem.message}</p>
                        <p className="text-[11px] text-[#60757D] tabular-nums">
                          {rem.channel} · {formatShortDate(rem.dueDate)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-white border border-[#E2EBE8] p-5 space-y-3">
                <h3 className="font-display text-sm font-bold text-[#102026]">Canales de aviso</h3>
                {(['push', 'whatsapp', 'email'] as const).map((ch) => (
                  <label key={ch} className="flex items-center justify-between text-sm text-[#3B5158] cursor-pointer">
                    <span>{ch === 'push' ? 'Notificaciones Push' : ch === 'whatsapp' ? 'WhatsApp' : 'Correo electrónico'}</span>
                    <input
                      type="checkbox"
                      checked={currentOwner.preferredChannels[ch]}
                      onChange={(e) =>
                        updateOwnerChannels(currentOwner.id, {
                          ...currentOwner.preferredChannels,
                          [ch]: e.target.checked,
                        })
                      }
                      className="accent-[#00796B] w-4 h-4"
                    />
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#102026]">
              Historial clínico, recetas y reseñas
            </h1>
            <p className="mt-1 text-sm text-[#52676F]">
              Consulta diagnósticos y recetas emitidas para tus mascotas y califica tus consultas concluidas.
            </p>
          </div>

          {pendingReviewApts.length > 0 && (
            <div className="rounded-2xl bg-[#EFFAF8] border border-[#BFE3DB] p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-[#00796B]">
                Consultas pendientes de calificar
              </h2>
              <div className="divide-y divide-[#D5ECE6]">
                {pendingReviewApts.map((apt) => (
                  <div key={apt.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-sm">
                      <span className="font-semibold text-[#102026]">{apt.vetName}</span>
                      <span aria-hidden="true" className="mx-2 text-[#9CC9BE]">·</span>
                      <span className="text-[#3B5158]">{apt.petName} ({formatShortDate(apt.date)})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReviewApt(apt)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#00796B] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Star className="w-3.5 h-3.5" />
                      Dejar reseña
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {myRecords.length === 0 ? (
            <EmptyState
              icon={<FileText className="w-8 h-8" />}
              title="Sin recetas o diagnósticos para tus mascotas"
              description="Cuando el médico veterinario concluya una consulta y emita la receta digital, aparecerá aquí lista para descargar en PDF."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myRecords.map((rec) => (
                <div key={rec.id} className="rounded-2xl bg-white border border-[#E2EBE8] p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#102026]">
                        {rec.petName} · {formatShortDate(rec.date)}
                      </h3>
                      <p className="text-xs text-[#52676F]">
                        {rec.vetName} · {rec.clinicName}
                      </p>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-[#52676F]">
                      {rec.id}
                    </span>
                  </div>
                  <p className="text-sm text-[#3B5158]">{rec.diagnosis}</p>
                  <p className="text-xs text-[#52676F]">
                    {rec.weightKg} kg · {rec.prescription.length} medicamento(s) prescrito(s)
                  </p>
                  <div className="pt-2 border-t border-[#EEF3F1] flex items-center justify-between">
                    <span className="text-xs text-[#60757D]">Céd. {rec.licenseNumber}</span>
                    <button
                      type="button"
                      onClick={() => setOpenPrescription(rec)}
                      className="px-3.5 py-2 min-h-[38px] rounded-xl bg-[#00796B] text-white text-xs font-semibold hover:bg-[#006357] cursor-pointer"
                    >
                      Ver receta PDF
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Vet Profile & Online Booking Modal */}
      {activeVetLive && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102026]/50 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
          onClick={() => setSelectedVet(null)}
        >
          <div
            className="w-full max-w-3xl rounded-2xl bg-white shadow-xl border border-[#E2EBE8] overflow-hidden my-auto max-h-[92dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-36 sm:h-44 w-full bg-[#EAF2EF] shrink-0">
              <SafeImage
                src={activeVetLive.clinicPhotoUrl}
                alt={activeVetLive.clinicName}
                kind="clinic"
                className="w-full h-full"
              />
              <button
                type="button"
                onClick={() => setSelectedVet(null)}
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 text-[#102026] flex items-center justify-center shadow cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto p-5 sm:p-6 space-y-6">
              <div className="flex items-start gap-4">
                <SafeImage
                  src={activeVetLive.photoUrl}
                  alt={activeVetLive.name}
                  kind="vet"
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl shrink-0"
                />
                <div className="min-w-0">
                  <h2 className="font-display text-xl font-bold text-[#102026]">{activeVetLive.name}</h2>
                  <p className="text-sm text-[#3B5158]">{activeVetLive.clinicName}</p>
                  <p className="text-xs text-[#52676F] mt-1 tabular-nums">
                    Cédula verificada: {activeVetLive.licenseNumber} · Calificación {activeVetLive.rating.toFixed(1)} ({activeVetLive.reviewsCount} reseñas)
                  </p>
                  <p className="text-xs text-[#52676F] mt-0.5">{activeVetLive.address}</p>
                </div>
              </div>

              <p className="text-sm text-[#3B5158] leading-relaxed">{activeVetLive.bio}</p>

              {activeVetLive.is24Hours && (
                <div className="rounded-xl bg-[#FEF2F2] border border-[#F5C6C6] px-4 py-3 flex items-center justify-between gap-3 text-sm text-[#DC2626]">
                  <span className="font-semibold">Atención de urgencias 24 horas disponible</span>
                  <a
                    href={`tel:${activeVetLive.emergencyPhone}`}
                    onClick={() => recordVetClick(activeVetLive.id)}
                    className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold underline shrink-0"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    {activeVetLive.emergencyPhone}
                  </a>
                </div>
              )}

              {/* Booking Form with Real Dynamic Availability */}
              <form onSubmit={handleBook} className="rounded-2xl bg-[#F6F9F8] border border-[#E2EBE8] p-4 sm:p-5 space-y-4">
                <h3 className="font-display text-base font-bold text-[#102026]">Agendar cita en línea</h3>

                {bookingError && (
                  <p className="text-xs font-medium text-[#DC2626] bg-[#FEF2F2] border border-[#F5C6C6] rounded-lg px-3 py-2">
                    {bookingError}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#52676F] mb-1">Servicio</label>
                    <select
                      value={bookingServiceIdx}
                      onChange={(e) => {
                        const idx = Number(e.target.value);
                        setBookingServiceIdx(idx);
                        const m = activeVetLive.services[idx]?.modality[0];
                        if (m) setBookingModality(m);
                        setBookingTime('');
                      }}
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm bg-white"
                    >
                      {activeVetLive.services.map((s, i) => (
                        <option key={s.id} value={i}>
                          {s.name} — {formatCurrency(s.price)} ({s.durationMin} min)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#52676F] mb-1">Mascota</label>
                    <select
                      value={bookingPetId}
                      onChange={(e) => setBookingPetId(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm bg-white"
                    >
                      <option value="">Selecciona una mascota</option>
                      {myPets.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.species})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#52676F] mb-1">Fecha</label>
                    <input
                      type="date"
                      value={bookingDate}
                      min={todayISO()}
                      onChange={(e) => {
                        setBookingDate(e.target.value);
                        setBookingTime('');
                      }}
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm bg-white tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#52676F] mb-1">Modalidad</label>
                    <select
                      value={bookingModality}
                      onChange={(e) => setBookingModality(e.target.value as Modality)}
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm bg-white"
                    >
                      {(activeVetLive.services[bookingServiceIdx]?.modality || ['clinic']).map((m) => (
                        <option key={m} value={m}>
                          {MODALITY_LABELS[m]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Interactive slot grid */}
                <div>
                  <label className="block text-xs font-medium text-[#52676F] mb-2">
                    Horarios disponibles para {formatShortDate(bookingDate)}
                  </label>
                  {bookingSlots.length === 0 ? (
                    <p className="text-xs text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] rounded-xl px-3 py-2">
                      La clínica no tiene consulta programada para este día. Elige otra fecha.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {bookingSlots.map((slot) => (
                        <button
                          key={slot.time}
                          type="button"
                          disabled={!slot.available}
                          onClick={() => {
                            setBookingTime(slot.time);
                            setBookingError('');
                          }}
                          title={
                            slot.available
                              ? 'Horario disponible'
                              : slot.reason === 'blocked'
                              ? 'Horario bloqueado por el médico'
                              : slot.reason === 'past'
                              ? 'Horario pasado'
                              : 'Horario ocupado'
                          }
                          className={`px-3 py-1.5 min-h-[36px] rounded-lg border text-xs font-mono tabular-nums transition-colors ${
                            !slot.available
                              ? 'border-[#E2EBE8] bg-[#EDF2F0] text-[#94A8A2] line-through cursor-not-allowed'
                              : bookingTime === slot.time
                              ? 'bg-[#00796B] text-white border-[#00796B] font-semibold cursor-pointer'
                              : 'bg-white text-[#102026] border-[#DCE7E3] hover:border-[#00796B] cursor-pointer'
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
                    <label className="block text-xs font-medium text-[#52676F] mb-1">Método de pago</label>
                    <select
                      value={bookingPayment}
                      onChange={(e) => setBookingPayment(e.target.value as PaymentMethod)}
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm bg-white"
                    >
                      <option value="online">Pago en línea (confirmación inmediata)</option>
                      <option value="clinic_card">Tarjeta en clínica</option>
                      <option value="clinic_cash">Efectivo en clínica</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#52676F] mb-1">Motivo o notas (opcional)</label>
                    <input
                      type="text"
                      value={bookingNotes}
                      onChange={(e) => setBookingNotes(e.target.value)}
                      placeholder="Ej. Control anual, síntomas recientes..."
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm bg-white"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={currentOwner.blocked || !bookingTime}
                  className="w-full min-h-[44px] rounded-xl bg-[#00796B] text-white text-sm font-semibold hover:bg-[#006357] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {currentOwner.blocked ? 'Cuenta restringida' : 'Confirmar reserva'}
                </button>
              </form>

              {/* Verified Reviews with Report button */}
              <div className="space-y-3">
                <h3 className="font-display text-base font-bold text-[#102026]">Reseñas verificadas</h3>
                {state.reviews.filter((r) => r.vetId === activeVetLive.id && r.status === 'published').length === 0 ? (
                  <p className="text-xs text-[#52676F]">Aún no hay reseñas publicadas para este especialista.</p>
                ) : (
                  state.reviews
                    .filter((r) => r.vetId === activeVetLive.id && r.status === 'published')
                    .map((rev) => (
                      <div key={rev.id} className="pb-3 border-b border-[#EEF3F1] last:border-b-0 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#102026]">{rev.ownerName}</span>
                          <div className="flex items-center gap-3">
                            <span className="tabular-nums text-[#52676F]">
                              {rev.rating}/5 · {formatShortDate(rev.date)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setReportingReviewId(rev.id);
                                setReportReason('');
                              }}
                              className="inline-flex items-center gap-1 text-[11px] text-[#60757D] hover:text-[#DC2626] cursor-pointer"
                            >
                              <Flag className="w-3 h-3" />
                              Reportar
                            </button>
                          </div>
                        </div>
                        <p className="text-sm text-[#3B5158]">{rev.comment}</p>
                        {rev.vetReply && (
                          <p className="text-xs text-[#00796B] pl-3 pt-1">
                            Respuesta del médico: {rev.vetReply}
                          </p>
                        )}
                      </div>
                    ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Pet Modal */}
      {showPetForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102026]/45 backdrop-blur-xs p-4 overflow-y-auto"
          onClick={() => setShowPetForm(false)}
        >
          <form
            onSubmit={handleSavePet}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-[#E2EBE8] space-y-3.5 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#102026]">
                {editingPet ? `Editar a ${editingPet.name}` : 'Registrar mascota'}
              </h3>
              <button type="button" onClick={() => setShowPetForm(false)} className="text-[#52676F] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-4">
              <SafeImage src={petPhotoUrl} alt={petName || 'Mascota'} kind="pet" className="w-16 h-16 rounded-2xl shrink-0" />
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[#DCE7E3] text-xs font-medium text-[#102026] hover:bg-[#F6F9F8] cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#00796B]" />
                <span>Subir foto</span>
                <input type="file" accept="image/*" onChange={handlePetPhotoUpload} className="hidden" />
              </label>
            </div>

            <div>
              <label className="block text-xs text-[#52676F] mb-1">Nombre</label>
              <input required value={petName} onChange={(e) => setPetName(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#52676F] mb-1">Especie</label>
                <select value={petSpecies} onChange={(e) => setPetSpecies(e.target.value as Pet['species'])} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm bg-white">
                  <option value="Perro">Perro</option>
                  <option value="Gato">Gato</option>
                  <option value="Conejo">Conejo</option>
                  <option value="Ave">Ave</option>
                  <option value="Reptil">Reptil</option>
                  <option value="Otro">Otro</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#52676F] mb-1">Raza</label>
                <input value={petBreed} onChange={(e) => setPetBreed(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#52676F] mb-1">Edad (años)</label>
                <input type="number" min={0} value={petAge} onChange={(e) => setPetAge(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm tabular-nums" />
              </div>
              <div>
                <label className="block text-xs text-[#52676F] mb-1">Peso (kg)</label>
                <input type="number" step="0.1" min={0.1} value={petWeight} onChange={(e) => setPetWeight(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm tabular-nums" />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#52676F] mb-1">Alergias o condiciones</label>
              <input value={petAllergies} onChange={(e) => setPetAllergies(e.target.value)} placeholder="Ninguna conocida" className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
            </div>
            <div>
              <label className="block text-xs text-[#52676F] mb-1">Microchip (opcional)</label>
              <input value={petMicrochip} onChange={(e) => setPetMicrochip(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm font-mono tabular-nums" />
            </div>
            <button type="submit" className="w-full min-h-[42px] rounded-xl bg-[#00796B] text-white text-sm font-semibold hover:bg-[#006357] cursor-pointer">
              {editingPet ? 'Guardar cambios' : 'Guardar mascota'}
            </button>
          </form>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleApt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102026]/45 backdrop-blur-xs p-4"
          onClick={() => setRescheduleApt(null)}
        >
          <form
            onSubmit={handleConfirmReschedule}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-[#E2EBE8] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-base font-bold text-[#102026]">
              Reagendar cita — {rescheduleApt.petName}
            </h3>
            {resError && <p className="text-xs text-[#DC2626]">{resError}</p>}
            <div>
              <label className="block text-xs text-[#52676F] mb-1">Nueva fecha</label>
              <input
                type="date"
                min={todayISO()}
                value={resDate}
                onChange={(e) => {
                  setResDate(e.target.value);
                  setResTime('');
                }}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-[#52676F] mb-2">Horarios disponibles</label>
              {rescheduleSlots.length === 0 ? (
                <p className="text-xs text-[#B45309]">Sin consulta este día.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {rescheduleSlots.map((slot) => (
                    <button
                      key={slot.time}
                      type="button"
                      disabled={!slot.available}
                      onClick={() => setResTime(slot.time)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-mono tabular-nums ${
                        !slot.available
                          ? 'bg-[#EDF2F0] text-[#94A8A2] line-through cursor-not-allowed'
                          : resTime === slot.time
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
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRescheduleApt(null)} className="px-4 py-2 rounded-xl border border-[#DCE7E3] text-sm cursor-pointer">
                Cancelar
              </button>
              <button type="submit" disabled={!resTime} className="px-4 py-2 rounded-xl bg-[#00796B] text-white text-sm font-semibold cursor-pointer disabled:opacity-50">
                Guardar nuevo horario
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Report Review Modal */}
      {reportingReviewId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102026]/45 backdrop-blur-xs p-4"
          onClick={() => setReportingReviewId(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              reportReview(reportingReviewId, reportReason);
              setReportingReviewId(null);
            }}
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-[#E2EBE8] space-y-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-base font-bold text-[#102026]">Reportar reseña</h3>
            <textarea
              required
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Explica por qué esta reseña debe revisarse..."
              className="w-full p-3 rounded-xl border border-[#DCE7E3] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReportingReviewId(null)} className="px-4 py-2 rounded-xl border border-[#DCE7E3] text-sm cursor-pointer">
                Cancelar
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#DC2626] text-white text-sm font-semibold cursor-pointer">
                Enviar reporte
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Vaccine Modal */}
      {vaccinePet && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102026]/45 backdrop-blur-xs p-4"
          onClick={() => setVaccinePet(null)}
        >
          <form
            onSubmit={handleAddVaccine}
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-[#E2EBE8] space-y-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-base font-bold text-[#102026]">
              Agregar vacuna — {vaccinePet.name}
            </h3>
            <div>
              <label className="block text-xs text-[#52676F] mb-1">Vacuna o desparasitación</label>
              <input required value={vacName} onChange={(e) => setVacName(e.target.value)} placeholder="Ej. Antirrábica" className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
            </div>
            <div>
              <label className="block text-xs text-[#52676F] mb-1">Próxima dosis</label>
              <input type="date" value={vacNextDate} onChange={(e) => setVacNextDate(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs text-[#52676F] mb-1">Lote (opcional)</label>
              <input value={vacBatch} onChange={(e) => setVacBatch(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setVaccinePet(null)} className="px-4 py-2 rounded-xl border border-[#DCE7E3] text-sm cursor-pointer">
                Cancelar
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#00796B] text-white text-sm font-semibold cursor-pointer">
                Guardar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Review Modal */}
      {reviewApt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102026]/45 backdrop-blur-xs p-4"
          onClick={() => setReviewApt(null)}
        >
          <form
            onSubmit={handleSubmitReview}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-[#E2EBE8] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-lg font-bold text-[#102026]">
              Calificar a {reviewApt.vetName}
            </h3>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setReviewRating(n)}
                  className="p-1 cursor-pointer"
                  aria-label={`${n} estrellas`}
                >
                  <Star
                    className={`w-7 h-7 ${
                      n <= reviewRating ? 'fill-[#D97706] text-[#D97706]' : 'text-[#CBD9D4]'
                    }`}
                  />
                </button>
              ))}
            </div>
            <textarea
              required
              rows={3}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="¿Cómo fue la atención recibida para tu mascota?"
              className="w-full p-3 rounded-xl border border-[#DCE7E3] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReviewApt(null)} className="px-4 py-2 rounded-xl border border-[#DCE7E3] text-sm cursor-pointer">
                Cancelar
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#00796B] text-white text-sm font-semibold cursor-pointer">
                Publicar reseña
              </button>
            </div>
          </form>
        </div>
      )}

      <PrescriptionModal record={openPrescription} onClose={() => setOpenPrescription(null)} />
      <VideoChatModal
        appointment={chatAppointment?.apt || null}
        senderRole="owner"
        initialMode={chatAppointment?.mode}
        onClose={() => setChatAppointment(null)}
      />
    </AppShell>
  );
}
