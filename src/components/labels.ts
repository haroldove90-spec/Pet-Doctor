import type { AppointmentStatus, Modality, PaymentMethod, UserRole, VerificationStatus } from '../types';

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
