import type {
  Appointment,
  AppointmentStatus,
  Modality,
  PaymentMethod,
  UserRole,
  VaccineRecord,
  VetProfile,
  VerificationStatus,
} from '../types';

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrador',
  owner: 'Dueño de Mascota',
  vet: 'Médico Veterinario',
  reception: 'Recepción de Clínica',
};

export const MODALITY_LABELS: Record<Modality, string> = {
  clinic: 'En clínica',
  video: 'Videoconsulta',
  home: 'A domicilio',
};

export const STATUS_LABELS: Record<AppointmentStatus, { label: string; color: string }> = {
  pending: { label: 'Pendiente', color: 'text-[#B45309]' },
  confirmed: { label: 'Confirmada', color: 'text-[#0284C7]' },
  checked_in: { label: 'En sala de espera', color: 'text-[#00796B]' },
  in_progress: { label: 'En consulta', color: 'text-[#044F47]' },
  completed: { label: 'Completada', color: 'text-[#15803D]' },
  cancelled: { label: 'Cancelada', color: 'text-[#DC2626]' },
};

export const VERIFICATION_LABELS: Record<VerificationStatus, { label: string; color: string }> = {
  verified: { label: 'Verificado', color: 'text-[#15803D]' },
  pending: { label: 'En revisión', color: 'text-[#B45309]' },
  rejected: { label: 'Observaciones', color: 'text-[#DC2626]' },
  suspended: { label: 'Suspendida', color: 'text-[#DC2626]' },
};

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  online: 'Pago en línea',
  clinic_cash: 'Efectivo en clínica',
  clinic_card: 'Tarjeta en clínica',
  transfer: 'Transferencia',
};

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatShortDate(iso: string): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function minutesToTime(totalMin: number): string {
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

const WEEKDAY_NAMES_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export function getWeekdayLabelES(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return 'Lun';
  const dt = new Date(y, m - 1, d);
  return WEEKDAY_NAMES_ES[dt.getDay()];
}

export interface SlotStatus {
  time: string;
  available: boolean;
  reason?: 'booked' | 'blocked' | 'closed';
}

export function checkScheduleAvailability(
  vet: VetProfile,
  appointments: Appointment[],
  date: string,
  time: string,
  durationMin: number,
  ignoreAppointmentId?: string
): { ok: boolean; reason?: 'booked' | 'blocked' | 'closed'; message?: string } {
  const dayLabel = getWeekdayLabelES(date);
  const daySchedule = vet.schedule.find((s) => s.day === dayLabel);
  if (daySchedule && !daySchedule.active) {
    return { ok: false, reason: 'closed', message: `El médico no atiende los ${dayLabel}.` };
  }

  const startMin = timeToMinutes(time);
  const endMin = startMin + durationMin;

  if (daySchedule && daySchedule.active) {
    const workStart = timeToMinutes(daySchedule.start);
    const workEnd = timeToMinutes(daySchedule.end);
    if (startMin < workStart || endMin > workEnd) {
      return {
        ok: false,
        reason: 'closed',
        message: `Fuera de horario laboral (${daySchedule.start} – ${daySchedule.end}).`,
      };
    }
  }

  const blocked = vet.blockedSlots.some((b) => {
    if (b.date !== date) return false;
    const bStart = timeToMinutes(b.startTime);
    const bEnd = timeToMinutes(b.endTime);
    return startMin < bEnd && endMin > bStart;
  });
  if (blocked) {
    return { ok: false, reason: 'blocked', message: 'El médico tiene bloqueado ese horario.' };
  }

  const overlap = appointments.some((existing) => {
    if (existing.id === ignoreAppointmentId) return false;
    if (existing.vetId !== vet.id || existing.date !== date || existing.status === 'cancelled') {
      return false;
    }
    const eStart = timeToMinutes(existing.time);
    const eEnd = eStart + (existing.durationMin || 30);
    return startMin < eEnd && endMin > eStart;
  });
  if (overlap) {
    return {
      ok: false,
      reason: 'booked',
      message: 'Ese horario se empalma con otra cita ya agendada.',
    };
  }

  return { ok: true };
}

export function getAvailableTimeSlots(
  vet: VetProfile,
  appointments: Appointment[],
  date: string,
  durationMin: number,
  ignoreAppointmentId?: string
): SlotStatus[] {
  const dayLabel = getWeekdayLabelES(date);
  const daySchedule = vet.schedule.find((s) => s.day === dayLabel);
  if (daySchedule && !daySchedule.active) {
    return [];
  }
  const start = daySchedule ? timeToMinutes(daySchedule.start) : 9 * 60;
  const end = daySchedule ? timeToMinutes(daySchedule.end) : 18 * 60;
  const step = Math.max(20, Math.min(60, vet.consultationDurationMin || 30));

  const slots: SlotStatus[] = [];
  for (let cur = start; cur + durationMin <= end; cur += step) {
    const t = minutesToTime(cur);
    const check = checkScheduleAvailability(vet, appointments, date, t, durationMin, ignoreAppointmentId);
    slots.push({ time: t, available: check.ok, reason: check.reason });
  }
  return slots;
}

export function computeVaccineStatus(nextDueDate: string): VaccineRecord['status'] {
  if (!nextDueDate) return 'applied';
  const today = new Date(todayISO() + 'T00:00:00');
  const due = new Date(nextDueDate + 'T00:00:00');
  const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'overdue';
  if (diffDays <= 21) return 'upcoming';
  return 'applied';
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
    reader.readAsDataURL(file);
  });
}
