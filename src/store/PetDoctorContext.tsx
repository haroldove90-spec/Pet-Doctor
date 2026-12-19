import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { checkScheduleAvailability, computeVaccineStatus, todayISO } from '../components/labels';
import { createEmptyState, createSeedState } from '../data/seedData';
import {
  clearSupabaseRecordsIfConfigured,
  deleteSupabaseRecord,
  fetchSupabaseTable,
  isSupabaseConfigured,
  upsertSupabaseRecord,
  type SupabaseClearResult,
} from '../lib/supabaseAdapter';
import type {
  Appointment,
  AppointmentStatus,
  BlockedSlot,
  ChatMessage,
  Invoice,
  MedicalRecord,
  OwnerProfile,
  PaymentMethod,
  PaymentStatus,
  Pet,
  PetDoctorState,
  PlanId,
  Review,
  Specialty,
  SubscriptionPlan,
  VaccineRecord,
  VetProfile,
  VerificationStatus,
} from '../types';

const STORAGE_KEY = 'pet_doctor_state_v1';
const CLEARED_FLAG_KEY = 'pet_doctor_sample_data_cleared';

export interface ToastNotice {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'warning';
}

interface PetDoctorContextValue {
  state: PetDoctorState;
  sampleDataCleared: boolean;
  toasts: ToastNotice[];
  notify: (text: string, tone?: ToastNotice['tone']) => void;
  dismissToast: (id: string) => void;

  // Global reset & Supabase clear
  clearAllSampleData: () => Promise<SupabaseClearResult>;

  // Admin actions
  setVetVerification: (vetId: string, status: VerificationStatus, reason?: string) => void;
  addSpecialty: (spec: Omit<Specialty, 'id'>) => void;
  updateSpecialty: (id: string, patch: Partial<Specialty>) => void;
  toggleSpecialty: (id: string) => void;
  addPlan: (plan: Omit<SubscriptionPlan, 'id'> & { id?: PlanId }) => void;
  updatePlan: (id: PlanId, patch: Partial<SubscriptionPlan>) => void;
  togglePlanActive: (id: PlanId) => void;
  toggleInvoiceStatus: (id: string, status: Invoice['status']) => void;
  moderateReview: (reviewId: string, status: Review['status']) => void;
  reportReview: (reviewId: string, reason: string) => void;
  toggleOwnerBlocked: (ownerId: string) => void;

  // Owner / Pet actions
  addPet: (pet: Omit<Pet, 'id'>) => void;
  updatePet: (petId: string, patch: Partial<Pet>) => void;
  deletePet: (petId: string) => void;
  addVaccineToPet: (petId: string, vaccine: Omit<VaccineRecord, 'id' | 'status'>) => void;
  updateOwnerChannels: (ownerId: string, channels: OwnerProfile['preferredChannels']) => void;
  markReminderRead: (id: string) => void;

  // Vet / Clinic actions
  registerVet: (vet: Omit<VetProfile, 'id'>) => void;
  updateVetProfile: (vetId: string, patch: Partial<VetProfile>) => void;
  addBlockedSlot: (vetId: string, slot: Omit<BlockedSlot, 'id'>) => void;
  removeBlockedSlot: (vetId: string, slotId: string) => void;
  replyToReview: (reviewId: string, reply: string) => void;
  changeVetPlan: (vetId: string, planId: PlanId) => void;
  recordVetView: (vetId: string) => void;
  recordVetClick: (vetId: string) => void;

  // Appointments & End-to-End flow
  createAppointment: (apt: Omit<Appointment, 'id' | 'createdAt'>) => { ok: boolean; error?: string; appointment?: Appointment };
  updateAppointmentStatus: (id: string, status: AppointmentStatus) => void;
  rescheduleAppointment: (id: string, date: string, time: string) => { ok: boolean; error?: string };
  registerCounterPayment: (id: string, method: PaymentMethod, status?: PaymentStatus) => void;
  sendAppointmentReminder: (id: string) => void;
  addMedicalRecord: (record: Omit<MedicalRecord, 'id'>, newVaccines?: Omit<VaccineRecord, 'id' | 'status'>[]) => MedicalRecord;
  addReview: (review: Omit<Review, 'id' | 'date' | 'status'>) => void;
  sendChatMessage: (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => void;
  setActiveVetId: (id: string) => void;
  setActiveClinicId: (id: string) => void;
  addInvoice: (inv: Omit<Invoice, 'id'>) => void;
}

const PetDoctorContext = createContext<PetDoctorContextValue | null>(null);

function recalculateVetRating(vets: VetProfile[], reviews: Review[], vetId: string): VetProfile[] {
  const published = reviews.filter((r) => r.vetId === vetId && r.status === 'published');
  const avg =
    published.length > 0
      ? Number((published.reduce((acc, r) => acc + r.rating, 0) / published.length).toFixed(1))
      : 5.0;
  return vets.map((v) =>
    v.id === vetId ? { ...v, rating: avg, reviewsCount: published.length } : v
  );
}

function hydrateVaccineStatuses(state: PetDoctorState): PetDoctorState {
  return {
    ...state,
    pets: state.pets.map((p) => ({
      ...p,
      vaccines: p.vaccines.map((v) => ({
        ...v,
        status: computeVaccineStatus(v.nextDueDate),
      })),
    })),
  };
}

function loadInitialState(): { state: PetDoctorState; cleared: boolean } {
  try {
    const cleared = localStorage.getItem(CLEARED_FLAG_KEY) === 'true';
    const raw = localStorage.getItem(STORAGE_KEY);
    if (cleared) {
      if (raw) {
        return { state: hydrateVaccineStatuses(JSON.parse(raw) as PetDoctorState), cleared: true };
      }
      return { state: createEmptyState(), cleared: true };
    }
    if (raw) {
      return { state: hydrateVaccineStatuses(JSON.parse(raw) as PetDoctorState), cleared: false };
    }
  } catch {
    // Fallback cleanly if storage is unavailable
  }
  return { state: hydrateVaccineStatuses(createSeedState()), cleared: false };
}

export function PetDoctorProvider({ children }: { children: React.ReactNode }) {
  const initial = useMemo(() => loadInitialState(), []);
  const [state, setState] = useState<PetDoctorState>(initial.state);
  const [sampleDataCleared, setSampleDataCleared] = useState<boolean>(initial.cleared);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  // Optional initial hydration from Supabase when configured
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let active = true;
    (async () => {
      const [vets, pets, appointments, medicalRecords, reviews, specialties, plans, invoices, messages, reminders, owners] =
        await Promise.all([
          fetchSupabaseTable<VetProfile>('vets'),
          fetchSupabaseTable<Pet>('pets'),
          fetchSupabaseTable<Appointment>('appointments'),
          fetchSupabaseTable<MedicalRecord>('medical_records'),
          fetchSupabaseTable<Review>('reviews'),
          fetchSupabaseTable<Specialty>('specialties'),
          fetchSupabaseTable<SubscriptionPlan>('plans'),
          fetchSupabaseTable<Invoice>('invoices'),
          fetchSupabaseTable<ChatMessage>('chat_messages'),
          fetchSupabaseTable<PetDoctorState['reminders'][number]>('reminders'),
          fetchSupabaseTable<OwnerProfile>('owners'),
        ]);
      if (!active) return;
      const hasAnyCloudData = [vets, pets, appointments, specialties, plans].some(
        (arr) => Array.isArray(arr) && arr.length > 0
      );
      if (!hasAnyCloudData) return;
      setState((prev) =>
        hydrateVaccineStatuses({
          ...prev,
          vets: vets ?? prev.vets,
          pets: pets ?? prev.pets,
          appointments: appointments ?? prev.appointments,
          medicalRecords: medicalRecords ?? prev.medicalRecords,
          reviews: reviews ?? prev.reviews,
          specialties: specialties ?? prev.specialties,
          plans: plans ?? prev.plans,
          invoices: invoices ?? prev.invoices,
          messages: messages ?? prev.messages,
          reminders: reminders ?? prev.reminders,
          owners: owners ?? prev.owners,
        })
      );
    })();
    return () => {
      active = false;
    };
  }, []);

  const notify = useCallback((text: string, tone: ToastNotice['tone'] = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const clearAllSampleData = useCallback(async (): Promise<SupabaseClearResult> => {
    const supaResult = await clearSupabaseRecordsIfConfigured();
    try {
      localStorage.setItem(CLEARED_FLAG_KEY, 'true');
      localStorage.setItem(STORAGE_KEY, JSON.stringify(createEmptyState()));
    } catch {
      // Ignore storage errors
    }
    setSampleDataCleared(true);
    setState(createEmptyState());
    if (supaResult.configured) {
      if (supaResult.errors.length === 0) {
        notify('Datos borrados localmente y en Supabase. No volverán a aparecer.');
      } else {
        notify('Datos locales borrados. Algunos registros de Supabase requieren revisión.', 'warning');
      }
    } else {
      notify('Datos de muestra eliminados. Este navegador no volverá a mostrarlos.');
    }
    return supaResult;
  }, [notify]);

  const setVetVerification = useCallback(
    (vetId: string, status: VerificationStatus, reason?: string) => {
      setState((prev) => {
        const nextVets = prev.vets.map((v) =>
          v.id === vetId ? { ...v, verificationStatus: status, rejectionReason: reason } : v
        );
        const updated = nextVets.find((v) => v.id === vetId);
        if (updated) void upsertSupabaseRecord('vets', updated);
        return { ...prev, vets: nextVets };
      });
      const label =
        status === 'verified'
          ? 'Perfil aprobado y publicado en el buscador'
          : status === 'rejected'
          ? 'Perfil marcado con observaciones'
          : status === 'suspended'
          ? 'Cuenta suspendida'
          : 'Perfil enviado a revisión';
      notify(label, status === 'verified' ? 'success' : 'info');
    },
    [notify]
  );

  const addSpecialty = useCallback(
    (spec: Omit<Specialty, 'id'>) => {
      const id = `sp-${Date.now()}`;
      const record = { ...spec, id };
      setState((prev) => ({ ...prev, specialties: [...prev.specialties, record] }));
      void upsertSupabaseRecord('specialties', record);
      notify('Especialidad agregada al catálogo');
    },
    [notify]
  );

  const updateSpecialty = useCallback(
    (id: string, patch: Partial<Specialty>) => {
      setState((prev) => {
        const next = prev.specialties.map((s) => (s.id === id ? { ...s, ...patch } : s));
        const updated = next.find((s) => s.id === id);
        if (updated) void upsertSupabaseRecord('specialties', updated);
        return { ...prev, specialties: next };
      });
      notify('Especialidad actualizada');
    },
    [notify]
  );

  const toggleSpecialty = useCallback(
    (id: string) => {
      setState((prev) => {
        const next = prev.specialties.map((s) => (s.id === id ? { ...s, active: !s.active } : s));
        const updated = next.find((s) => s.id === id);
        if (updated) void upsertSupabaseRecord('specialties', updated);
        return { ...prev, specialties: next };
      });
      notify('Estado del servicio actualizado', 'info');
    },
    [notify]
  );

  const addPlan = useCallback(
    (plan: Omit<SubscriptionPlan, 'id'> & { id?: PlanId }) => {
      const id = (plan.id || `plan-${Date.now()}`) as PlanId;
      const newPlan: SubscriptionPlan = { ...plan, id };
      setState((prev) => ({ ...prev, plans: [...prev.plans, newPlan] }));
      void upsertSupabaseRecord('plans', newPlan);
      notify('Plan creado en la plataforma');
    },
    [notify]
  );

  const updatePlan = useCallback(
    (id: PlanId, patch: Partial<SubscriptionPlan>) => {
      setState((prev) => {
        const next = prev.plans.map((p) => (p.id === id ? { ...p, ...patch } : p));
        const updated = next.find((p) => p.id === id);
        if (updated) void upsertSupabaseRecord('plans', updated);
        return { ...prev, plans: next };
      });
      notify('Plan actualizado');
    },
    [notify]
  );

  const togglePlanActive = useCallback(
    (id: PlanId) => {
      setState((prev) => {
        const next = prev.plans.map((p) => (p.id === id ? { ...p, active: !p.active } : p));
        const updated = next.find((p) => p.id === id);
        if (updated) void upsertSupabaseRecord('plans', updated);
        return { ...prev, plans: next };
      });
      notify('Visibilidad del plan actualizada', 'info');
    },
    [notify]
  );

  const toggleInvoiceStatus = useCallback(
    (id: string, status: Invoice['status']) => {
      setState((prev) => {
        const next = prev.invoices.map((i) => (i.id === id ? { ...i, status } : i));
        const updated = next.find((i) => i.id === id);
        if (updated) void upsertSupabaseRecord('invoices', updated);
        return { ...prev, invoices: next };
      });
      notify(status === 'paid' ? 'Factura marcada como pagada' : 'Factura marcada como pendiente', 'info');
    },
    [notify]
  );

  const moderateReview = useCallback(
    (reviewId: string, status: Review['status']) => {
      setState((prev) => {
        const target = prev.reviews.find((r) => r.id === reviewId);
        const nextReviews = prev.reviews.map((r) =>
          r.id === reviewId ? { ...r, status, reported: status === 'flagged' } : r
        );
        const updated = nextReviews.find((r) => r.id === reviewId);
        if (updated) void upsertSupabaseRecord('reviews', updated);
        const nextVets = target
          ? recalculateVetRating(prev.vets, nextReviews, target.vetId)
          : prev.vets;
        return {
          ...prev,
          reviews: nextReviews,
          vets: nextVets,
        };
      });
      notify(
        status === 'published'
          ? 'Reseña aprobada y calificación recalculada'
          : status === 'hidden'
          ? 'Reseña ocultada y calificación recalculada'
          : 'Reseña marcada para revisión',
        'info'
      );
    },
    [notify]
  );

  const reportReview = useCallback(
    (reviewId: string, reason: string) => {
      setState((prev) => {
        const nextReviews = prev.reviews.map((r) =>
          r.id === reviewId
            ? {
                ...r,
                reported: true,
                reportReason: reason.trim() || 'Reportada por usuario para revisión.',
                status: 'flagged' as const,
              }
            : r
        );
        const updated = nextReviews.find((r) => r.id === reviewId);
        if (updated) void upsertSupabaseRecord('reviews', updated);
        const target = prev.reviews.find((r) => r.id === reviewId);
        return {
          ...prev,
          reviews: nextReviews,
          vets: target ? recalculateVetRating(prev.vets, nextReviews, target.vetId) : prev.vets,
        };
      });
      notify('Reseña enviada al equipo de moderación', 'info');
    },
    [notify]
  );

  const toggleOwnerBlocked = useCallback(
    (ownerId: string) => {
      setState((prev) => {
        const next = prev.owners.map((o) => (o.id === ownerId ? { ...o, blocked: !o.blocked } : o));
        const updated = next.find((o) => o.id === ownerId);
        if (updated) void upsertSupabaseRecord('owners', updated);
        return { ...prev, owners: next };
      });
      notify('Estado de la cuenta actualizado', 'info');
    },
    [notify]
  );

  const addPet = useCallback(
    (pet: Omit<Pet, 'id'>) => {
      const id = `pet-${Date.now()}`;
      setState((prev) => {
        const hasOwner = prev.owners.some((o) => o.id === pet.ownerId);
        const nextOwners = hasOwner
          ? prev.owners
          : [
              ...prev.owners,
              {
                id: pet.ownerId,
                name: pet.ownerName || 'Dueño de Mascota',
                email: '',
                phone: pet.ownerPhone || '',
                city: 'Ciudad de México',
                preferredChannels: { push: true, whatsapp: true, email: true },
              },
            ];
        const created: Pet = { ...pet, id };
        void upsertSupabaseRecord('pets', created);
        return {
          ...prev,
          owners: nextOwners,
          activeOwnerId: prev.activeOwnerId || pet.ownerId,
          pets: [created, ...prev.pets],
        };
      });
      notify(`${pet.name} ha sido registrado`);
    },
    [notify]
  );

  const updatePet = useCallback(
    (petId: string, patch: Partial<Pet>) => {
      setState((prev) => {
        const next = prev.pets.map((p) => (p.id === petId ? { ...p, ...patch } : p));
        const updated = next.find((p) => p.id === petId);
        if (updated) void upsertSupabaseRecord('pets', updated);
        return { ...prev, pets: next };
      });
      notify('Perfil de mascota actualizado');
    },
    [notify]
  );

  const deletePet = useCallback(
    (petId: string) => {
      setState((prev) => ({ ...prev, pets: prev.pets.filter((p) => p.id !== petId) }));
      void deleteSupabaseRecord('pets', petId);
      notify('Mascota eliminada del registro', 'info');
    },
    [notify]
  );

  const addVaccineToPet = useCallback(
    (petId: string, vaccine: Omit<VaccineRecord, 'id' | 'status'>) => {
      const id = `vac-${Date.now()}`;
      const status = computeVaccineStatus(vaccine.nextDueDate);
      setState((prev) => {
        const pet = prev.pets.find((p) => p.id === petId);
        const reminderOwnerId = pet?.ownerId || prev.activeOwnerId || 'owner-1';
        const nextPets = prev.pets.map((p) =>
          p.id === petId ? { ...p, vaccines: [{ ...vaccine, id, status }, ...p.vaccines] } : p
        );
        const updatedPet = nextPets.find((p) => p.id === petId);
        if (updatedPet) void upsertSupabaseRecord('pets', updatedPet);
        return {
          ...prev,
          pets: nextPets,
          reminders: [
            {
              id: `rem-${Date.now()}`,
              ownerId: reminderOwnerId,
              type: 'vaccine',
              title: `${status === 'overdue' ? 'Refuerzo vencido' : 'Próxima vacuna'}: ${vaccine.name}`,
              message: `${pet?.name || 'Tu mascota'} tiene dosis programada para el ${vaccine.nextDueDate}.`,
              dueDate: vaccine.nextDueDate,
              channel: 'WhatsApp',
              read: false,
            },
            ...prev.reminders,
          ],
        };
      });
      notify('Cartilla de vacunación actualizada');
    },
    [notify]
  );

  const updateOwnerChannels = useCallback(
    (ownerId: string, channels: OwnerProfile['preferredChannels']) => {
      setState((prev) => {
        const next = prev.owners.map((o) =>
          o.id === ownerId ? { ...o, preferredChannels: channels } : o
        );
        const updated = next.find((o) => o.id === ownerId);
        if (updated) void upsertSupabaseRecord('owners', updated);
        return { ...prev, owners: next };
      });
      notify('Preferencias de notificación guardadas');
    },
    [notify]
  );

  const markReminderRead = useCallback((id: string) => {
    setState((prev) => {
      const next = prev.reminders.map((r) => (r.id === id ? { ...r, read: true } : r));
      const updated = next.find((r) => r.id === id);
      if (updated) void upsertSupabaseRecord('reminders', updated);
      return { ...prev, reminders: next };
    });
  }, []);

  const registerVet = useCallback(
    (vet: Omit<VetProfile, 'id'>) => {
      const id = `vet-${Date.now()}`;
      const created: VetProfile = { ...vet, id };
      void upsertSupabaseRecord('vets', created);
      setState((prev) => ({
        ...prev,
        vets: [created, ...prev.vets],
        activeVetId: prev.activeVetId || id,
        activeClinicId: prev.activeClinicId || vet.clinicId,
      }));
      notify('Perfil veterinario registrado y enviado a validación');
    },
    [notify]
  );

  const updateVetProfile = useCallback(
    (vetId: string, patch: Partial<VetProfile>) => {
      setState((prev) => {
        const next = prev.vets.map((v) => (v.id === vetId ? { ...v, ...patch } : v));
        const updated = next.find((v) => v.id === vetId);
        if (updated) void upsertSupabaseRecord('vets', updated);
        return { ...prev, vets: next };
      });
      notify('Perfil profesional actualizado');
    },
    [notify]
  );

  const addBlockedSlot = useCallback(
    (vetId: string, slot: Omit<BlockedSlot, 'id'>) => {
      const id = `blk-${Date.now()}`;
      setState((prev) => {
        const next = prev.vets.map((v) =>
          v.id === vetId ? { ...v, blockedSlots: [...v.blockedSlots, { ...slot, id }] } : v
        );
        const updated = next.find((v) => v.id === vetId);
        if (updated) void upsertSupabaseRecord('vets', updated);
        return { ...prev, vets: next };
      });
      notify('Bloqueo de horario registrado');
    },
    [notify]
  );

  const removeBlockedSlot = useCallback(
    (vetId: string, slotId: string) => {
      setState((prev) => {
        const next = prev.vets.map((v) =>
          v.id === vetId
            ? { ...v, blockedSlots: v.blockedSlots.filter((b) => b.id !== slotId) }
            : v
        );
        const updated = next.find((v) => v.id === vetId);
        if (updated) void upsertSupabaseRecord('vets', updated);
        return { ...prev, vets: next };
      });
      notify('Horario liberado', 'info');
    },
    [notify]
  );

  const replyToReview = useCallback(
    (reviewId: string, reply: string) => {
      setState((prev) => {
        const next = prev.reviews.map((r) =>
          r.id === reviewId
            ? { ...r, vetReply: reply, vetReplyDate: todayISO() }
            : r
        );
        const updated = next.find((r) => r.id === reviewId);
        if (updated) void upsertSupabaseRecord('reviews', updated);
        return { ...prev, reviews: next };
      });
      notify('Respuesta publicada en la reseña');
    },
    [notify]
  );

  const changeVetPlan = useCallback(
    (vetId: string, planId: PlanId) => {
      setState((prev) => {
        const plan = prev.plans.find((p) => p.id === planId);
        const vet = prev.vets.find((v) => v.id === vetId);
        const newInvoice: Invoice | null =
          plan && vet && plan.monthlyPrice > 0
            ? {
                id: `inv-${Date.now()}`,
                vetId: vet.id,
                vetName: vet.name,
                clinicName: vet.clinicName,
                planName: plan.name,
                type: 'subscription',
                amount: plan.monthlyPrice,
                status: 'paid',
                date: todayISO(),
                concept: `Suscripción mensual — ${plan.name}`,
              }
            : null;
        const nextVets = prev.vets.map((v) => (v.id === vetId ? { ...v, planId } : v));
        const updatedVet = nextVets.find((v) => v.id === vetId);
        if (updatedVet) void upsertSupabaseRecord('vets', updatedVet);
        if (newInvoice) void upsertSupabaseRecord('invoices', newInvoice);
        return {
          ...prev,
          vets: nextVets,
          invoices: newInvoice ? [newInvoice, ...prev.invoices] : prev.invoices,
        };
      });
      notify('Suscripción actualizada');
    },
    [notify]
  );

  const recordVetView = useCallback((vetId: string) => {
    setState((prev) => ({
      ...prev,
      vets: prev.vets.map((v) =>
        v.id === vetId ? { ...v, profileViews: v.profileViews + 1 } : v
      ),
    }));
  }, []);

  const recordVetClick = useCallback((vetId: string) => {
    setState((prev) => ({
      ...prev,
      vets: prev.vets.map((v) =>
        v.id === vetId ? { ...v, profileClicks: v.profileClicks + 1 } : v
      ),
    }));
  }, []);

  const createAppointment = useCallback(
    (apt: Omit<Appointment, 'id' | 'createdAt'>) => {
      const owner = state.owners.find((o) => o.id === apt.ownerId);
      if (owner?.blocked) {
        return {
          ok: false,
          error: 'Tu cuenta está bloqueada temporalmente por administración. Contacta soporte.',
        };
      }

      const vet = state.vets.find((v) => v.id === apt.vetId);
      if (vet) {
        const check = checkScheduleAvailability(
          vet,
          state.appointments,
          apt.date,
          apt.time,
          apt.durationMin || vet.consultationDurationMin || 30
        );
        if (!check.ok) {
          return { ok: false, error: check.message || 'Horario no disponible.' };
        }
      }

      const appointment: Appointment = {
        ...apt,
        id: `apt-${Date.now()}`,
        createdAt: todayISO(),
      };
      void upsertSupabaseRecord('appointments', appointment);

      const newInvoices: Invoice[] = [];
      let revenueDelta = 0;

      if (apt.paymentStatus === 'paid') {
        revenueDelta = apt.price;
        newInvoices.push({
          id: `inv-${Date.now()}`,
          vetId: apt.vetId,
          vetName: apt.vetName,
          clinicName: apt.clinicName,
          planName: 'Consulta',
          type: 'consultation',
          amount: apt.price,
          status: 'paid',
          date: apt.date,
          concept: `Pago ${apt.paymentMethod === 'online' ? 'en línea' : 'en clínica'} — ${apt.petName} (${apt.serviceName})`,
        });

        const plan = vet ? state.plans.find((p) => p.id === vet.planId) : undefined;
        const commPct = plan?.commissionPct ?? 4;
        if (apt.paymentMethod === 'online' && commPct > 0) {
          newInvoices.push({
            id: `inv-com-${Date.now()}`,
            vetId: apt.vetId,
            vetName: apt.vetName,
            clinicName: apt.clinicName,
            planName: plan?.name || 'Comisión',
            type: 'commission',
            amount: Math.round((apt.price * commPct) / 100),
            status: 'pending',
            date: apt.date,
            concept: `Comisión cita en línea (${commPct}%) — ${apt.petName}`,
          });
        }
      }

      setState((prev) => ({
        ...prev,
        appointments: [appointment, ...prev.appointments],
        invoices: [...newInvoices, ...prev.invoices],
        vets:
          revenueDelta > 0
            ? prev.vets.map((v) =>
                v.id === apt.vetId ? { ...v, monthlyRevenue: v.monthlyRevenue + revenueDelta } : v
              )
            : prev.vets,
        reminders: [
          {
            id: `rem-${Date.now()}`,
            ownerId: apt.ownerId,
            type: 'appointment',
            title: `Cita agendada: ${apt.petName}`,
            message: `${apt.serviceName} con ${apt.vetName} el ${apt.date} a las ${apt.time}.`,
            dueDate: apt.date,
            channel: 'WhatsApp',
            read: false,
          },
          ...prev.reminders,
        ],
      }));
      notify(`Cita confirmada para ${apt.petName} el ${apt.date} a las ${apt.time}`);
      return { ok: true, appointment };
    },
    [notify, state.appointments, state.owners, state.plans, state.vets]
  );

  const updateAppointmentStatus = useCallback(
    (id: string, status: AppointmentStatus) => {
      setState((prev) => {
        const target = prev.appointments.find((a) => a.id === id);
        const wasPaidAndCancelled =
          target && status === 'cancelled' && target.status !== 'cancelled' && target.paymentStatus === 'paid';

        const nextAppointments = prev.appointments.map((a) => {
          if (a.id !== id) return a;
          return {
            ...a,
            status,
            paymentStatus: wasPaidAndCancelled ? ('refunded' as const) : a.paymentStatus,
          };
        });
        const updatedApt = nextAppointments.find((a) => a.id === id);
        if (updatedApt) void upsertSupabaseRecord('appointments', updatedApt);

        const nextVets = wasPaidAndCancelled
          ? prev.vets.map((v) =>
              v.id === target.vetId
                ? { ...v, monthlyRevenue: Math.max(0, v.monthlyRevenue - target.price) }
                : v
            )
          : prev.vets;

        const refundInvoice: Invoice[] = wasPaidAndCancelled
          ? [
              {
                id: `inv-ref-${Date.now()}`,
                vetId: target.vetId,
                vetName: target.vetName,
                clinicName: target.clinicName,
                planName: 'Reembolso',
                type: 'consultation',
                amount: -target.price,
                status: 'paid',
                date: todayISO(),
                concept: `Reembolso por cancelación — ${target.petName} (${target.serviceName})`,
              },
            ]
          : [];
        if (wasPaidAndCancelled) {
          const updatedVet = nextVets.find((v) => v.id === target.vetId);
          if (updatedVet) void upsertSupabaseRecord('vets', updatedVet);
          if (refundInvoice[0]) void upsertSupabaseRecord('invoices', refundInvoice[0]);
        }

        const addReviewReminder =
          target && status === 'completed'
            ? [
                {
                  id: `rem-rev-${Date.now()}`,
                  ownerId: target.ownerId,
                  type: 'review' as const,
                  title: `Califica tu atención con ${target.vetName}`,
                  message: `Comparte tu experiencia tras la consulta de ${target.petName}.`,
                  dueDate: todayISO(),
                  channel: 'Push' as const,
                  read: false,
                },
              ]
            : [];
        return {
          ...prev,
          appointments: nextAppointments,
          vets: nextVets,
          invoices: [...refundInvoice, ...prev.invoices],
          reminders: [...addReviewReminder, ...prev.reminders],
        };
      });
      const labels: Record<AppointmentStatus, string> = {
        pending: 'Cita marcada como pendiente',
        confirmed: 'Cita confirmada',
        checked_in: 'Check-in registrado en sala de espera',
        in_progress: 'Paciente en consulta',
        completed: 'Consulta cerrada y lista para reseña',
        cancelled: 'Cita cancelada (reembolso aplicado si estaba pagada)',
      };
      notify(labels[status], status === 'cancelled' ? 'info' : 'success');
    },
    [notify]
  );

  const rescheduleAppointment = useCallback(
    (id: string, date: string, time: string) => {
      const target = state.appointments.find((a) => a.id === id);
      if (!target) return { ok: false, error: 'Cita no encontrada.' };
      const vet = state.vets.find((v) => v.id === target.vetId);
      if (vet) {
        const check = checkScheduleAvailability(
          vet,
          state.appointments,
          date,
          time,
          target.durationMin || 30,
          id
        );
        if (!check.ok) return { ok: false, error: check.message || 'Ese horario no está disponible.' };
      }
      setState((prev) => {
        const nextAppointments = prev.appointments.map((a) =>
          a.id === id ? { ...a, date, time, status: 'confirmed' as const } : a
        );
        const updatedApt = nextAppointments.find((a) => a.id === id);
        if (updatedApt) void upsertSupabaseRecord('appointments', updatedApt);
        return {
          ...prev,
          appointments: nextAppointments,
          reminders: [
            {
              id: `rem-res-${Date.now()}`,
              ownerId: target.ownerId,
              type: 'appointment',
              title: `Cita reagendada: ${target.petName}`,
              message: `Nuevo horario con ${target.vetName}: ${date} a las ${time}.`,
              dueDate: date,
              channel: 'WhatsApp',
              read: false,
            },
            ...prev.reminders,
          ],
        };
      });
      notify(`Cita reagendada para el ${date} a las ${time}`);
      return { ok: true };
    },
    [notify, state.appointments, state.vets]
  );

  const registerCounterPayment = useCallback(
    (id: string, method: PaymentMethod, status: PaymentStatus = 'paid') => {
      setState((prev) => {
        const target = prev.appointments.find((a) => a.id === id);
        if (!target) return prev;
        const inv: Invoice = {
          id: `inv-${Date.now()}`,
          vetId: target.vetId,
          vetName: target.vetName,
          clinicName: target.clinicName,
          planName: 'Consulta',
          type: 'consultation',
          amount: target.price,
          status: 'paid',
          date: todayISO(),
          concept: `Pago mostrador — ${target.petName} (${target.serviceName})`,
        };
        const nextAppointments = prev.appointments.map((a) =>
          a.id === id ? { ...a, paymentMethod: method, paymentStatus: status } : a
        );
        const nextVets = prev.vets.map((v) =>
          v.id === target.vetId ? { ...v, monthlyRevenue: v.monthlyRevenue + target.price } : v
        );
        const updatedApt = nextAppointments.find((a) => a.id === id);
        const updatedVet = nextVets.find((v) => v.id === target.vetId);
        if (updatedApt) void upsertSupabaseRecord('appointments', updatedApt);
        if (updatedVet) void upsertSupabaseRecord('vets', updatedVet);
        void upsertSupabaseRecord('invoices', inv);
        return {
          ...prev,
          appointments: nextAppointments,
          invoices: [inv, ...prev.invoices],
          vets: nextVets,
        };
      });
      notify('Pago registrado en mostrador');
    },
    [notify]
  );

  const sendAppointmentReminder = useCallback(
    (id: string) => {
      setState((prev) => {
        const nextAppointments = prev.appointments.map((a) =>
          a.id === id ? { ...a, reminderSent: true } : a
        );
        const updatedApt = nextAppointments.find((a) => a.id === id);
        if (updatedApt) void upsertSupabaseRecord('appointments', updatedApt);
        return {
          ...prev,
          appointments: nextAppointments,
        };
      });
      notify('Recordatorio enviado por WhatsApp y Push');
    },
    [notify]
  );

  const addMedicalRecord = useCallback(
    (
      record: Omit<MedicalRecord, 'id'>,
      newVaccines?: Omit<VaccineRecord, 'id' | 'status'>[]
    ): MedicalRecord => {
      const id = `REC-${Date.now().toString().slice(-6)}`;
      const fullRecord: MedicalRecord = { ...record, id };
      void upsertSupabaseRecord('medical_records', fullRecord);

      setState((prev) => {
        const aptOwnerId =
          prev.appointments.find((a) => a.id === record.appointmentId)?.ownerId ||
          prev.pets.find((p) => p.id === record.petId)?.ownerId ||
          prev.activeOwnerId;
        const nextPets = prev.pets.map((p) => {
          if (p.id !== record.petId) return p;
          const addedVacs = (newVaccines || []).map((v, idx) => ({
            ...v,
            id: `vac-${Date.now()}-${idx}`,
            status: computeVaccineStatus(v.nextDueDate),
          }));
          return {
            ...p,
            weightKg: record.weightKg,
            vaccines: [...addedVacs, ...p.vaccines],
          };
        });
        const nextAppointments = prev.appointments.map((a) =>
          a.id === record.appointmentId ? { ...a, status: 'completed' as const } : a
        );
        const updatedPet = nextPets.find((p) => p.id === record.petId);
        const updatedApt = nextAppointments.find((a) => a.id === record.appointmentId);
        if (updatedPet) void upsertSupabaseRecord('pets', updatedPet);
        if (updatedApt) void upsertSupabaseRecord('appointments', updatedApt);
        const followUpRem = record.nextFollowUpDate
          ? {
              id: `rem-fu-${Date.now()}`,
              ownerId: aptOwnerId,
              type: 'deworming' as const,
              title: `Seguimiento médico para ${record.petName}`,
              message: `Control o próxima vacuna recomendada con ${record.vetName}.`,
              dueDate: record.nextFollowUpDate,
              channel: 'WhatsApp' as const,
              read: false,
            }
          : null;
        if (followUpRem) void upsertSupabaseRecord('reminders', followUpRem);
        return {
          ...prev,
          medicalRecords: [fullRecord, ...prev.medicalRecords],
          pets: nextPets,
          appointments: nextAppointments,
          reminders: followUpRem ? [followUpRem, ...prev.reminders] : prev.reminders,
        };
      });
      notify('Expediente guardado, receta emitida y cita completada');
      return fullRecord;
    },
    [notify]
  );

  const addReview = useCallback(
    (review: Omit<Review, 'id' | 'date' | 'status'>) => {
      const id = `rev-${Date.now()}`;
      setState((prev) => {
        const newRev: Review = { ...review, id, date: todayISO(), status: 'published' };
        void upsertSupabaseRecord('reviews', newRev);
        const nextReviews: Review[] = [newRev, ...prev.reviews];
        const nextReminders = prev.reminders.map((r) =>
          r.type === 'review' &&
          (r.message.includes(review.petName) || r.title.includes(review.vetName))
            ? { ...r, read: true }
            : r
        );
        const nextVets = recalculateVetRating(prev.vets, nextReviews, review.vetId);
        const nextAppointments = prev.appointments.map((a) =>
          a.id === review.appointmentId ? { ...a, hasReview: true } : a
        );
        const updatedVet = nextVets.find((v) => v.id === review.vetId);
        const updatedApt = nextAppointments.find((a) => a.id === review.appointmentId);
        if (updatedVet) void upsertSupabaseRecord('vets', updatedVet);
        if (updatedApt) void upsertSupabaseRecord('appointments', updatedApt);
        nextReminders.forEach((r, idx) => {
          if (r.read && !prev.reminders[idx]?.read) {
            void upsertSupabaseRecord('reminders', r);
          }
        });
        return {
          ...prev,
          reviews: nextReviews,
          reminders: nextReminders,
          vets: nextVets,
          appointments: nextAppointments,
        };
      });
      notify('Gracias por compartir tu reseña verificada');
    },
    [notify]
  );

  const sendChatMessage = useCallback((msg: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    const now = new Date();
    const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const fullMsg: ChatMessage = { ...msg, id: `msg-${Date.now()}`, timestamp };
    void upsertSupabaseRecord('chat_messages', fullMsg);
    setState((prev) => ({
      ...prev,
      messages: [...prev.messages, fullMsg],
    }));
  }, []);

  const setActiveVetId = useCallback((id: string) => {
    setState((prev) => ({ ...prev, activeVetId: id }));
  }, []);

  const setActiveClinicId = useCallback((id: string) => {
    setState((prev) => ({ ...prev, activeClinicId: id }));
  }, []);

  const addInvoice = useCallback((inv: Omit<Invoice, 'id'>) => {
    const fullInv: Invoice = { ...inv, id: `inv-${Date.now()}` };
    void upsertSupabaseRecord('invoices', fullInv);
    setState((prev) => ({
      ...prev,
      invoices: [fullInv, ...prev.invoices],
    }));
  }, []);

  const value: PetDoctorContextValue = {
    state,
    sampleDataCleared,
    toasts,
    notify,
    dismissToast,
    clearAllSampleData,
    setVetVerification,
    addSpecialty,
    updateSpecialty,
    toggleSpecialty,
    addPlan,
    updatePlan,
    togglePlanActive,
    toggleInvoiceStatus,
    moderateReview,
    reportReview,
    toggleOwnerBlocked,
    addPet,
    updatePet,
    deletePet,
    addVaccineToPet,
    updateOwnerChannels,
    markReminderRead,
    registerVet,
    updateVetProfile,
    addBlockedSlot,
    removeBlockedSlot,
    replyToReview,
    changeVetPlan,
    recordVetView,
    recordVetClick,
    createAppointment,
    updateAppointmentStatus,
    rescheduleAppointment,
    registerCounterPayment,
    sendAppointmentReminder,
    addMedicalRecord,
    addReview,
    sendChatMessage,
    setActiveVetId,
    setActiveClinicId,
    addInvoice,
  };

  return <PetDoctorContext.Provider value={value}>{children}</PetDoctorContext.Provider>;
}

export function usePetDoctor() {
  const ctx = useContext(PetDoctorContext);
  if (!ctx) throw new Error('usePetDoctor debe usarse dentro de PetDoctorProvider');
  return ctx;
}
