import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createEmptyState, createSeedState } from '../data/seedData';
import { clearSupabaseRecordsIfConfigured, type SupabaseClearResult } from '../lib/supabaseAdapter';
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
  updatePlan: (id: PlanId, patch: Partial<SubscriptionPlan>) => void;
  moderateReview: (reviewId: string, status: Review['status']) => void;
  toggleOwnerBlocked: (ownerId: string) => void;

  // Owner / Pet actions
  addPet: (pet: Omit<Pet, 'id'>) => void;
  updatePet: (petId: string, patch: Partial<Pet>) => void;
  deletePet: (petId: string) => void;
  addVaccineToPet: (petId: string, vaccine: Omit<VaccineRecord, 'id'>) => void;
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

  // Appointments & End-to-End flow
  createAppointment: (apt: Omit<Appointment, 'id' | 'createdAt'>) => { ok: boolean; error?: string; appointment?: Appointment };
  updateAppointmentStatus: (id: string, status: AppointmentStatus) => void;
  rescheduleAppointment: (id: string, date: string, time: string) => { ok: boolean; error?: string };
  registerCounterPayment: (id: string, method: PaymentMethod, status?: PaymentStatus) => void;
  sendAppointmentReminder: (id: string) => void;
  addMedicalRecord: (record: Omit<MedicalRecord, 'id'>, newVaccines?: Omit<VaccineRecord, 'id'>[]) => void;
  addReview: (review: Omit<Review, 'id' | 'date' | 'status'>) => void;
  sendChatMessage: (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => void;
  setActiveVetId: (id: string) => void;
  addInvoice: (inv: Omit<Invoice, 'id'>) => void;
}

const PetDoctorContext = createContext<PetDoctorContextValue | null>(null);

function loadInitialState(): { state: PetDoctorState; cleared: boolean } {
  try {
    const cleared = localStorage.getItem(CLEARED_FLAG_KEY) === 'true';
    const raw = localStorage.getItem(STORAGE_KEY);
    if (cleared) {
      if (raw) {
        return { state: JSON.parse(raw) as PetDoctorState, cleared: true };
      }
      return { state: createEmptyState(), cleared: true };
    }
    if (raw) {
      return { state: JSON.parse(raw) as PetDoctorState, cleared: false };
    }
  } catch {
    // Fallback cleanly if storage is unavailable
  }
  return { state: createSeedState(), cleared: false };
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
      setState((prev) => ({
        ...prev,
        vets: prev.vets.map((v) =>
          v.id === vetId ? { ...v, verificationStatus: status, rejectionReason: reason } : v
        ),
      }));
      const label =
        status === 'verified'
          ? 'Perfil aprobado y publicado en el buscador'
          : status === 'rejected'
          ? 'Perfil marcado con observaciones'
          : status === 'suspended'
          ? 'Cuenta suspendida'
          : 'Perfil en revisión';
      notify(label, status === 'verified' ? 'success' : 'info');
    },
    [notify]
  );

  const addSpecialty = useCallback(
    (spec: Omit<Specialty, 'id'>) => {
      const id = `sp-${Date.now()}`;
      setState((prev) => ({ ...prev, specialties: [...prev.specialties, { ...spec, id }] }));
      notify('Especialidad agregada al catálogo');
    },
    [notify]
  );

  const updateSpecialty = useCallback((id: string, patch: Partial<Specialty>) => {
    setState((prev) => ({
      ...prev,
      specialties: prev.specialties.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  }, []);

  const toggleSpecialty = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        specialties: prev.specialties.map((s) => (s.id === id ? { ...s, active: !s.active } : s)),
      }));
      notify('Estado del servicio actualizado', 'info');
    },
    [notify]
  );

  const updatePlan = useCallback(
    (id: PlanId, patch: Partial<SubscriptionPlan>) => {
      setState((prev) => ({
        ...prev,
        plans: prev.plans.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      }));
      notify('Plan actualizado');
    },
    [notify]
  );

  const moderateReview = useCallback(
    (reviewId: string, status: Review['status']) => {
      setState((prev) => ({
        ...prev,
        reviews: prev.reviews.map((r) =>
          r.id === reviewId ? { ...r, status, reported: status === 'flagged' } : r
        ),
      }));
      notify(
        status === 'published'
          ? 'Reseña aprobada y visible'
          : status === 'hidden'
          ? 'Reseña ocultada del perfil público'
          : 'Reseña marcada para revisión',
        'info'
      );
    },
    [notify]
  );

  const toggleOwnerBlocked = useCallback(
    (ownerId: string) => {
      setState((prev) => ({
        ...prev,
        owners: prev.owners.map((o) => (o.id === ownerId ? { ...o, blocked: !o.blocked } : o)),
      }));
      notify('Estado de la cuenta actualizado', 'info');
    },
    [notify]
  );

  const addPet = useCallback(
    (pet: Omit<Pet, 'id'>) => {
      const id = `pet-${Date.now()}`;
      setState((prev) => ({ ...prev, pets: [{ ...pet, id }, ...prev.pets] }));
      notify(`${pet.name} ha sido registrado`);
    },
    [notify]
  );

  const updatePet = useCallback(
    (petId: string, patch: Partial<Pet>) => {
      setState((prev) => ({
        ...prev,
        pets: prev.pets.map((p) => (p.id === petId ? { ...p, ...patch } : p)),
      }));
      notify('Perfil de mascota actualizado');
    },
    [notify]
  );

  const deletePet = useCallback(
    (petId: string) => {
      setState((prev) => ({ ...prev, pets: prev.pets.filter((p) => p.id !== petId) }));
      notify('Mascota eliminada del registro', 'info');
    },
    [notify]
  );

  const addVaccineToPet = useCallback(
    (petId: string, vaccine: Omit<VaccineRecord, 'id'>) => {
      const id = `vac-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        pets: prev.pets.map((p) =>
          p.id === petId ? { ...p, vaccines: [{ ...vaccine, id }, ...p.vaccines] } : p
        ),
        reminders: [
          {
            id: `rem-${Date.now()}`,
            ownerId: prev.activeOwnerId || 'owner-1',
            type: 'vaccine',
            title: `Próxima vacuna: ${vaccine.name}`,
            message: `Refuerzo programado para el ${vaccine.nextDueDate}.`,
            dueDate: vaccine.nextDueDate,
            channel: 'WhatsApp',
            read: false,
          },
          ...prev.reminders,
        ],
      }));
      notify('Cartilla de vacunación actualizada');
    },
    [notify]
  );

  const updateOwnerChannels = useCallback(
    (ownerId: string, channels: OwnerProfile['preferredChannels']) => {
      setState((prev) => ({
        ...prev,
        owners: prev.owners.map((o) =>
          o.id === ownerId ? { ...o, preferredChannels: channels } : o
        ),
      }));
      notify('Preferencias de notificación guardadas');
    },
    [notify]
  );

  const markReminderRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) => (r.id === id ? { ...r, read: true } : r)),
    }));
  }, []);

  const registerVet = useCallback(
    (vet: Omit<VetProfile, 'id'>) => {
      const id = `vet-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        vets: [{ ...vet, id }, ...prev.vets],
        activeVetId: prev.activeVetId || id,
        activeClinicId: prev.activeClinicId || vet.clinicId,
      }));
      notify('Perfil veterinario registrado y enviado a validación');
    },
    [notify]
  );

  const updateVetProfile = useCallback(
    (vetId: string, patch: Partial<VetProfile>) => {
      setState((prev) => ({
        ...prev,
        vets: prev.vets.map((v) => (v.id === vetId ? { ...v, ...patch } : v)),
      }));
      notify('Perfil profesional actualizado');
    },
    [notify]
  );

  const addBlockedSlot = useCallback(
    (vetId: string, slot: Omit<BlockedSlot, 'id'>) => {
      const id = `blk-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        vets: prev.vets.map((v) =>
          v.id === vetId ? { ...v, blockedSlots: [...v.blockedSlots, { ...slot, id }] } : v
        ),
      }));
      notify('Bloqueo de horario registrado');
    },
    [notify]
  );

  const removeBlockedSlot = useCallback((vetId: string, slotId: string) => {
    setState((prev) => ({
      ...prev,
      vets: prev.vets.map((v) =>
        v.id === vetId
          ? { ...v, blockedSlots: v.blockedSlots.filter((b) => b.id !== slotId) }
          : v
      ),
    }));
    notify('Horario liberado', 'info');
  }, [notify]);

  const replyToReview = useCallback(
    (reviewId: string, reply: string) => {
      setState((prev) => ({
        ...prev,
        reviews: prev.reviews.map((r) =>
          r.id === reviewId
            ? { ...r, vetReply: reply, vetReplyDate: new Date().toISOString().slice(0, 10) }
            : r
        ),
      }));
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
                date: new Date().toISOString().slice(0, 10),
                concept: `Cambio a ${plan.name}`,
              }
            : null;
        return {
          ...prev,
          vets: prev.vets.map((v) => (v.id === vetId ? { ...v, planId } : v)),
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
        v.id === vetId ? { ...v, profileViews: v.profileViews + 1, profileClicks: v.profileClicks + 1 } : v
      ),
    }));
  }, []);

  const createAppointment = useCallback(
    (apt: Omit<Appointment, 'id' | 'createdAt'>) => {
      const clash = state.appointments.some(
        (existing) =>
          existing.vetId === apt.vetId &&
          existing.date === apt.date &&
          existing.time === apt.time &&
          existing.status !== 'cancelled'
      );
      if (clash) {
        return { ok: false, error: 'Ya existe una cita agendada para ese médico en esa fecha y hora.' };
      }
      const vet = state.vets.find((v) => v.id === apt.vetId);
      const blocked = vet?.blockedSlots.some(
        (b) => b.date === apt.date && apt.time >= b.startTime && apt.time < b.endTime
      );
      if (blocked) {
        return { ok: false, error: 'El médico tiene bloqueado ese horario.' };
      }

      const appointment: Appointment = {
        ...apt,
        id: `apt-${Date.now()}`,
        createdAt: new Date().toISOString().slice(0, 10),
      };

      const invoice: Invoice | null =
        apt.paymentStatus === 'paid'
          ? {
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
            }
          : null;

      setState((prev) => ({
        ...prev,
        appointments: [appointment, ...prev.appointments],
        invoices: invoice ? [invoice, ...prev.invoices] : prev.invoices,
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
    [notify, state.appointments, state.vets]
  );

  const updateAppointmentStatus = useCallback(
    (id: string, status: AppointmentStatus) => {
      setState((prev) => {
        const target = prev.appointments.find((a) => a.id === id);
        const addReviewReminder =
          target && status === 'completed'
            ? [
                {
                  id: `rem-rev-${Date.now()}`,
                  ownerId: target.ownerId,
                  type: 'review' as const,
                  title: `Califica tu atención con ${target.vetName}`,
                  message: `Comparte tu experiencia tras la consulta de ${target.petName}.`,
                  dueDate: new Date().toISOString().slice(0, 10),
                  channel: 'Push' as const,
                  read: false,
                },
              ]
            : [];
        return {
          ...prev,
          appointments: prev.appointments.map((a) => (a.id === id ? { ...a, status } : a)),
          reminders: [...addReviewReminder, ...prev.reminders],
        };
      });
      const labels: Record<AppointmentStatus, string> = {
        pending: 'Cita marcada como pendiente',
        confirmed: 'Cita confirmada',
        checked_in: 'Check-in registrado en sala de espera',
        in_progress: 'Paciente en consulta',
        completed: 'Consulta cerrada y lista para reseña',
        cancelled: 'Cita cancelada',
      };
      notify(labels[status], status === 'cancelled' ? 'info' : 'success');
    },
    [notify]
  );

  const rescheduleAppointment = useCallback(
    (id: string, date: string, time: string) => {
      const target = state.appointments.find((a) => a.id === id);
      if (!target) return { ok: false, error: 'Cita no encontrada.' };
      const clash = state.appointments.some(
        (a) => a.id !== id && a.vetId === target.vetId && a.date === date && a.time === time && a.status !== 'cancelled'
      );
      if (clash) return { ok: false, error: 'Ese horario ya está ocupado.' };
      setState((prev) => ({
        ...prev,
        appointments: prev.appointments.map((a) =>
          a.id === id ? { ...a, date, time, status: 'confirmed' } : a
        ),
      }));
      notify(`Cita reagendada para el ${date} a las ${time}`);
      return { ok: true };
    },
    [notify, state.appointments]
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
          date: new Date().toISOString().slice(0, 10),
          concept: `Pago mostrador — ${target.petName} (${target.serviceName})`,
        };
        return {
          ...prev,
          appointments: prev.appointments.map((a) =>
            a.id === id ? { ...a, paymentMethod: method, paymentStatus: status } : a
          ),
          invoices: [inv, ...prev.invoices],
          vets: prev.vets.map((v) =>
            v.id === target.vetId ? { ...v, monthlyRevenue: v.monthlyRevenue + target.price } : v
          ),
        };
      });
      notify('Pago registrado en mostrador');
    },
    [notify]
  );

  const sendAppointmentReminder = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        appointments: prev.appointments.map((a) =>
          a.id === id ? { ...a, reminderSent: true } : a
        ),
      }));
      notify('Recordatorio enviado por WhatsApp y Push');
    },
    [notify]
  );

  const addMedicalRecord = useCallback(
    (record: Omit<MedicalRecord, 'id'>, newVaccines?: Omit<VaccineRecord, 'id'>[]) => {
      const id = `rec-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        medicalRecords: [{ ...record, id }, ...prev.medicalRecords],
        pets: prev.pets.map((p) => {
          if (p.id !== record.petId) return p;
          const addedVacs = (newVaccines || []).map((v, idx) => ({
            ...v,
            id: `vac-${Date.now()}-${idx}`,
          }));
          return {
            ...p,
            weightKg: record.weightKg,
            vaccines: [...addedVacs, ...p.vaccines],
          };
        }),
        appointments: prev.appointments.map((a) =>
          a.id === record.appointmentId ? { ...a, status: 'completed' } : a
        ),
        reminders: record.nextFollowUpDate
          ? [
              {
                id: `rem-fu-${Date.now()}`,
                ownerId:
                  prev.appointments.find((a) => a.id === record.appointmentId)?.ownerId ||
                  prev.activeOwnerId,
                type: 'deworming',
                title: `Seguimiento médico para ${record.petName}`,
                message: `Control o próxima vacuna recomendada con ${record.vetName}.`,
                dueDate: record.nextFollowUpDate,
                channel: 'WhatsApp',
                read: false,
              },
              ...prev.reminders,
            ]
          : prev.reminders,
      }));
      notify('Expediente guardado, receta emitida y cita completada');
    },
    [notify]
  );

  const addReview = useCallback(
    (review: Omit<Review, 'id' | 'date' | 'status'>) => {
      const id = `rev-${Date.now()}`;
      setState((prev) => {
        const nextReviews: Review[] = [
          { ...review, id, date: new Date().toISOString().slice(0, 10), status: 'published' },
          ...prev.reviews,
        ];
        const vetReviews = nextReviews.filter((r) => r.vetId === review.vetId && r.status === 'published');
        const avg =
          vetReviews.length > 0
            ? Number((vetReviews.reduce((acc, r) => acc + r.rating, 0) / vetReviews.length).toFixed(1))
            : 5;
        return {
          ...prev,
          reviews: nextReviews,
          vets: prev.vets.map((v) =>
            v.id === review.vetId ? { ...v, rating: avg, reviewsCount: vetReviews.length } : v
          ),
          appointments: prev.appointments.map((a) =>
            a.id === review.appointmentId ? { ...a, hasReview: true } : a
          ),
        };
      });
      notify('Gracias por compartir tu reseña verificada');
    },
    [notify]
  );

  const sendChatMessage = useCallback((msg: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    const now = new Date();
    const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setState((prev) => ({
      ...prev,
      messages: [...prev.messages, { ...msg, id: `msg-${Date.now()}`, timestamp }],
    }));
  }, []);

  const setActiveVetId = useCallback((id: string) => {
    setState((prev) => ({ ...prev, activeVetId: id }));
  }, []);

  const addInvoice = useCallback((inv: Omit<Invoice, 'id'>) => {
    setState((prev) => ({
      ...prev,
      invoices: [{ ...inv, id: `inv-${Date.now()}` }, ...prev.invoices],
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
    updatePlan,
    moderateReview,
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
    createAppointment,
    updateAppointmentStatus,
    rescheduleAppointment,
    registerCounterPayment,
    sendAppointmentReminder,
    addMedicalRecord,
    addReview,
    sendChatMessage,
    setActiveVetId,
    addInvoice,
  };

  return <PetDoctorContext.Provider value={value}>{children}</PetDoctorContext.Provider>;
}

export function usePetDoctor() {
  const ctx = useContext(PetDoctorContext);
  if (!ctx) throw new Error('usePetDoctor debe usarse dentro de PetDoctorProvider');
  return ctx;
}
