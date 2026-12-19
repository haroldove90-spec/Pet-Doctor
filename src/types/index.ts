export type UserRole = 'admin' | 'owner' | 'vet' | 'reception';

export type VerificationStatus = 'verified' | 'pending' | 'rejected' | 'suspended';

export type Modality = 'clinic' | 'video' | 'home';

export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'checked_in'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export type PaymentMethod = 'online' | 'clinic_cash' | 'clinic_card' | 'transfer';

export type PaymentStatus = 'paid' | 'pending' | 'refunded';

export type PlanId = 'basic' | 'featured' | 'clinic' | (string & {});

export interface Specialty {
  id: string;
  name: string;
  category: 'consulta' | 'prevencion' | 'especialidad' | 'urgencias' | 'bienestar';
  active: boolean;
  description: string;
}

export interface SubscriptionPlan {
  id: PlanId;
  name: string;
  audience: string;
  monthlyPrice: number;
  annualPrice: number;
  commissionPct: number;
  maxVets: number;
  featuredListing: boolean;
  features: string[];
  active: boolean;
}

export interface VetService {
  id: string;
  name: string;
  price: number;
  durationMin: number;
  modality: Modality[];
}

export interface BlockedSlot {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  reason: string;
}

export interface WeeklySchedule {
  day: string; // Lun, Mar...
  active: boolean;
  start: string;
  end: string;
}

export interface VetProfile {
  id: string;
  name: string;
  clinicName: string;
  clinicId: string;
  photoUrl: string;
  clinicPhotoUrl: string;
  licenseNumber: string; // Cédula profesional
  legalDocName: string;
  verificationStatus: VerificationStatus;
  rejectionReason?: string;
  bio: string;
  specialties: string[]; // Specialty IDs
  services: VetService[];
  address: string;
  zone: string;
  city: string;
  distanceKm: number;
  mapX: number; // 0..100 for interactive SVG map
  mapY: number; // 0..100
  is24Hours: boolean;
  availableToday: boolean;
  emergencyPhone: string;
  whatsapp: string;
  rating: number;
  reviewsCount: number;
  paymentMethods: string[];
  planId: PlanId;
  profileViews: number;
  profileClicks: number;
  consultationDurationMin: number;
  schedule: WeeklySchedule[];
  blockedSlots: BlockedSlot[];
  joinedAt: string;
  monthlyRevenue: number;
}

export interface VaccineRecord {
  id: string;
  name: string;
  appliedDate: string;
  nextDueDate: string;
  vetName: string;
  batch: string;
  status: 'applied' | 'upcoming' | 'overdue';
}

export interface Pet {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerPhone: string;
  name: string;
  species: 'Perro' | 'Gato' | 'Conejo' | 'Ave' | 'Reptil' | 'Otro';
  breed: string;
  ageYears: number;
  weightKg: number;
  allergies: string;
  photoUrl: string;
  microchip?: string;
  vaccines: VaccineRecord[];
}

export interface PrescriptionItem {
  medication: string;
  dose: string;
  frequency: string;
  duration: string;
}

export interface MedicalRecord {
  id: string;
  appointmentId: string;
  petId: string;
  petName: string;
  vetId: string;
  vetName: string;
  clinicName: string;
  licenseNumber: string;
  date: string;
  weightKg: number;
  temperatureC?: number;
  symptoms: string;
  diagnosis: string;
  notes: string;
  nextFollowUpDate?: string;
  prescription: PrescriptionItem[];
  vaccinesApplied?: string[];
}

export interface Appointment {
  id: string;
  vetId: string;
  vetName: string;
  clinicId: string;
  clinicName: string;
  petId: string;
  petName: string;
  ownerId: string;
  ownerName: string;
  ownerPhone: string;
  serviceName: string;
  price: number;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  durationMin: number;
  modality: Modality;
  status: AppointmentStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  source: 'app' | 'phone' | 'whatsapp' | 'walk_in';
  notes?: string;
  reminderSent?: boolean;
  hasReview?: boolean;
  createdAt: string;
}

export interface Review {
  id: string;
  vetId: string;
  vetName: string;
  appointmentId: string;
  ownerName: string;
  petName: string;
  rating: number;
  comment: string;
  date: string;
  vetReply?: string;
  vetReplyDate?: string;
  reported?: boolean;
  reportReason?: string;
  status: 'published' | 'hidden' | 'flagged';
}

export interface ChatMessage {
  id: string;
  appointmentId: string;
  vetId: string;
  ownerName: string;
  senderRole: 'owner' | 'vet';
  senderName: string;
  text: string;
  timestamp: string;
}

export interface Invoice {
  id: string;
  vetId: string;
  vetName: string;
  clinicName: string;
  planName: string;
  type: 'subscription' | 'commission' | 'consultation';
  amount: number;
  status: 'paid' | 'pending';
  date: string;
  concept: string;
}

export interface NotificationReminder {
  id: string;
  ownerId: string;
  type: 'appointment' | 'vaccine' | 'deworming' | 'review';
  title: string;
  message: string;
  dueDate: string;
  channel: 'Push' | 'WhatsApp' | 'Correo';
  read: boolean;
}

export interface OwnerProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  preferredChannels: {
    push: boolean;
    whatsapp: boolean;
    email: boolean;
  };
  blocked?: boolean;
}

export interface PetDoctorState {
  vets: VetProfile[];
  pets: Pet[];
  appointments: Appointment[];
  medicalRecords: MedicalRecord[];
  reviews: Review[];
  specialties: Specialty[];
  plans: SubscriptionPlan[];
  invoices: Invoice[];
  messages: ChatMessage[];
  reminders: NotificationReminder[];
  owners: OwnerProfile[];
  activeOwnerId: string;
  activeVetId: string;
  activeClinicId: string;
}
