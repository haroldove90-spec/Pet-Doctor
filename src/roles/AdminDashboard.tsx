import {
  Check,
  CreditCard,
  LayoutDashboard,
  MessageSquareWarning,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Tag,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { AppShell, type NavItem } from '../components/AppShell';
import { EmptyState } from '../components/EmptyState';
import { formatCurrency, formatShortDate, VERIFICATION_LABELS } from '../components/labels';
import { SafeImage } from '../components/SafeImage';
import { usePetDoctor } from '../store/PetDoctorContext';
import type { Invoice, PlanId, Specialty, VerificationStatus, VetProfile } from '../types';

interface AdminDashboardProps {
  onLogout: () => void;
}

const MONTH_LABELS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export function AdminDashboard({ onLogout }: AdminDashboardProps) {
  const {
    state,
    setVetVerification,
    addSpecialty,
    updateSpecialty,
    toggleSpecialty,
    addPlan,
    updatePlan,
    togglePlanActive,
    toggleInvoiceStatus,
    moderateReview,
    toggleOwnerBlocked,
  } = usePetDoctor();

  const [activeTab, setActiveTab] = useState('overview');

  // Verification filters
  const [verQuery, setVerQuery] = useState('');
  const [verStatusFilter, setVerStatusFilter] = useState<'all' | VerificationStatus>('all');
  const [rejectingVet, setRejectingVet] = useState<VetProfile | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Specialty catalog
  const [newSpecName, setNewSpecName] = useState('');
  const [newSpecDesc, setNewSpecDesc] = useState('');
  const [newSpecCat, setNewSpecCat] = useState<Specialty['category']>('consulta');
  const [editingSpec, setEditingSpec] = useState<Specialty | null>(null);
  const [editSpecName, setEditSpecName] = useState('');
  const [editSpecDesc, setEditSpecDesc] = useState('');
  const [editSpecCat, setEditSpecCat] = useState<Specialty['category']>('consulta');

  // Plans
  const [editingPlanId, setEditingPlanId] = useState<PlanId | null>(null);
  const [planMonthly, setPlanMonthly] = useState('');
  const [planAnnual, setPlanAnnual] = useState('');
  const [planComm, setPlanComm] = useState('');
  const [showNewPlanModal, setShowNewPlanModal] = useState(false);
  const [newPlanName, setNewPlanName] = useState('');
  const [newPlanAudience, setNewPlanAudience] = useState('');
  const [newPlanMonthly, setNewPlanMonthly] = useState('490');
  const [newPlanAnnual, setNewPlanAnnual] = useState('4900');
  const [newPlanComm, setNewPlanComm] = useState('6');

  // Invoice filters
  const [invoiceTypeFilter, setInvoiceTypeFilter] = useState<'all' | Invoice['type']>('all');
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<'all' | Invoice['status']>('all');

  const pendingVets = state.vets.filter((v) => v.verificationStatus === 'pending');
  const activeVets = state.vets.filter((v) => v.verificationStatus === 'verified');
  const flaggedReviews = state.reviews.filter((r) => r.status === 'flagged' || r.reported);
  const platformRevenue = state.invoices
    .filter((i) => (i.type === 'subscription' || i.type === 'commission') && i.status === 'paid')
    .reduce((sum, i) => sum + i.amount, 0);
  const pendingReceivables = state.invoices
    .filter((i) => (i.type === 'subscription' || i.type === 'commission') && i.status === 'pending')
    .reduce((sum, i) => sum + i.amount, 0);

  const filteredVets = useMemo(() => {
    return state.vets.filter((v) => {
      if (verStatusFilter !== 'all' && v.verificationStatus !== verStatusFilter) return false;
      if (verQuery.trim()) {
        const q = verQuery.toLowerCase();
        const hay = `${v.name} ${v.clinicName} ${v.licenseNumber} ${v.zone}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.vets, verQuery, verStatusFilter]);

  const filteredInvoices = useMemo(() => {
    return state.invoices.filter((inv) => {
      if (invoiceTypeFilter !== 'all' && inv.type !== invoiceTypeFilter) return false;
      if (invoiceStatusFilter !== 'all' && inv.status !== invoiceStatusFilter) return false;
      return true;
    });
  }, [state.invoices, invoiceTypeFilter, invoiceStatusFilter]);

  // Dynamic 6-month chart built strictly from real appointment dates
  const chartData = useMemo(() => {
    const now = new Date();
    const buckets: { key: string; label: string; value: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      buckets.push({ key, label: MONTH_LABELS[d.getMonth()], value: 0 });
    }
    for (const apt of state.appointments) {
      if (apt.status === 'cancelled') continue;
      const key = apt.date.slice(0, 7);
      const found = buckets.find((b) => b.key === key);
      if (found) found.value += 1;
    }
    return buckets;
  }, [state.appointments]);
  const chartMax = Math.max(1, ...chartData.map((d) => d.value));

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Panel general', shortLabel: 'Panel', icon: LayoutDashboard },
    {
      id: 'verification',
      label: 'Verificación',
      shortLabel: 'Perfiles',
      icon: ShieldCheck,
      badge: pendingVets.length,
    },
    { id: 'plans', label: 'Planes y cobros', shortLabel: 'Planes', icon: CreditCard },
    { id: 'catalog', label: 'Especialidades', shortLabel: 'Catálogo', icon: Tag },
    {
      id: 'moderation',
      label: 'Moderación y soporte',
      shortLabel: 'Soporte',
      icon: MessageSquareWarning,
      badge: flaggedReviews.length,
    },
  ];

  const handleAddSpec = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSpecName.trim()) return;
    addSpecialty({
      name: newSpecName.trim(),
      description: newSpecDesc.trim() || 'Servicio disponible en la red Pet Doctor.',
      category: newSpecCat,
      active: true,
    });
    setNewSpecName('');
    setNewSpecDesc('');
  };

  const openEditSpec = (spec: Specialty) => {
    setEditingSpec(spec);
    setEditSpecName(spec.name);
    setEditSpecDesc(spec.description);
    setEditSpecCat(spec.category);
  };

  const saveEditSpec = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSpec || !editSpecName.trim()) return;
    updateSpecialty(editingSpec.id, {
      name: editSpecName.trim(),
      description: editSpecDesc.trim(),
      category: editSpecCat,
    });
    setEditingSpec(null);
  };

  const startEditPlan = (planId: PlanId) => {
    const p = state.plans.find((pl) => pl.id === planId);
    if (!p) return;
    setEditingPlanId(planId);
    setPlanMonthly(String(p.monthlyPrice));
    setPlanAnnual(String(p.annualPrice));
    setPlanComm(String(p.commissionPct));
  };

  const savePlanEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlanId) return;
    updatePlan(editingPlanId, {
      monthlyPrice: Math.max(0, Number(planMonthly) || 0),
      annualPrice: Math.max(0, Number(planAnnual) || 0),
      commissionPct: Math.max(0, Math.min(50, Number(planComm) || 0)),
    });
    setEditingPlanId(null);
  };

  const handleCreatePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlanName.trim()) return;
    addPlan({
      name: newPlanName.trim(),
      audience: newPlanAudience.trim() || 'Para clínicas y especialistas',
      monthlyPrice: Math.max(0, Number(newPlanMonthly) || 0),
      annualPrice: Math.max(0, Number(newPlanAnnual) || 0),
      commissionPct: Math.max(0, Math.min(50, Number(newPlanComm) || 0)),
      maxVets: 3,
      featuredListing: true,
      features: ['Agenda en línea', 'Expediente clínico digital', 'Recordatorios automáticos'],
      active: true,
    });
    setNewPlanName('');
    setNewPlanAudience('');
    setShowNewPlanModal(false);
  };

  return (
    <AppShell
      role="admin"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onLogout={onLogout}
    >
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#102026]">
              Panel general de la plataforma
            </h1>
            <p className="mt-1 text-sm text-[#52676F]">
              Resumen real de clínicas verificadas, citas registradas e ingresos por membresías y comisiones.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white border border-[#E2EBE8] p-5">
              <p className="text-xs font-medium text-[#52676F]">Veterinarios activos</p>
              <p className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#102026] tabular-nums">
                {activeVets.length}
              </p>
              <p className="mt-1 text-xs text-[#60757D] tabular-nums">
                {pendingVets.length} pendientes de revisión
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-[#E2EBE8] p-5">
              <p className="text-xs font-medium text-[#52676F]">Citas agendadas</p>
              <p className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#102026] tabular-nums">
                {state.appointments.length}
              </p>
              <p className="mt-1 text-xs text-[#60757D] tabular-nums">
                {state.appointments.filter((a) => a.status === 'completed').length} completadas
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-[#E2EBE8] p-5">
              <p className="text-xs font-medium text-[#52676F]">Ingresos cobrados</p>
              <p className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#00796B] tabular-nums">
                {formatCurrency(platformRevenue)}
              </p>
              <p className="mt-1 text-xs text-[#60757D] tabular-nums">
                {formatCurrency(pendingReceivables)} por cobrar
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-[#E2EBE8] p-5">
              <p className="text-xs font-medium text-[#52676F]">Usuarios registrados</p>
              <p className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#102026] tabular-nums">
                {state.owners.length + state.vets.length}
              </p>
              <p className="mt-1 text-xs text-[#60757D] tabular-nums">
                {state.pets.length} mascotas con perfil
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 rounded-2xl bg-white border border-[#E2EBE8] p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2 mb-5">
                <h2 className="font-display text-base font-bold text-[#102026]">
                  Citas reales por mes
                </h2>
                <span className="text-xs text-[#52676F]">Últimos 6 meses</span>
              </div>
              {state.appointments.length === 0 ? (
                <div className="h-52 flex items-center justify-center text-sm text-[#52676F]">
                  No hay citas registradas para graficar todavía.
                </div>
              ) : (
                <div className="h-52 flex items-end gap-3 sm:gap-5 pt-4">
                  {chartData.map((bar) => (
                    <div key={bar.key} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                      <span className="text-[11px] font-mono tabular-nums text-[#52676F]">
                        {bar.value}
                      </span>
                      <div
                        className={`w-full max-w-12 rounded-t-lg transition-all duration-300 ${
                          bar.value > 0 ? 'bg-[#00796B]' : 'bg-[#E2EBE8]'
                        }`}
                        style={{
                          height: bar.value > 0 ? `${Math.max(10, (bar.value / chartMax) * 100)}%` : '6px',
                        }}
                      />
                      <span className="text-xs text-[#52676F]">{bar.label}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-white border border-[#E2EBE8] p-5 sm:p-6 flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="font-display text-base font-bold text-[#102026]">
                  Validaciones pendientes
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('verification')}
                  className="text-xs font-semibold text-[#00796B] hover:underline cursor-pointer"
                >
                  Ver todas
                </button>
              </div>
              {pendingVets.length === 0 ? (
                <p className="text-sm text-[#52676F] my-auto">
                  No hay solicitudes de cédula profesional pendientes en este momento.
                </p>
              ) : (
                <div className="space-y-3">
                  {pendingVets.map((vet) => (
                    <div key={vet.id} className="pb-3 border-b border-[#EEF3F1] last:border-b-0 last:pb-0">
                      <p className="text-sm font-semibold text-[#102026]">{vet.name}</p>
                      <p className="text-xs text-[#52676F]">
                        {vet.clinicName} · {vet.licenseNumber}
                      </p>
                      <div className="mt-2.5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setVetVerification(vet.id, 'verified')}
                          className="px-3 py-1.5 rounded-lg bg-[#00796B] text-white text-xs font-semibold hover:bg-[#006357] cursor-pointer"
                        >
                          Aprobar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRejectingVet(vet);
                            setRejectReason('');
                          }}
                          className="px-3 py-1.5 rounded-lg border border-[#DCE7E3] text-xs font-medium text-[#52676F] hover:text-[#DC2626] cursor-pointer"
                        >
                          Observaciones
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'verification' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#102026]">
              Validación y verificación de perfiles
            </h1>
            <p className="mt-1 text-sm text-[#52676F]">
              Revisa cédula profesional, clínica, ubicación y documentos legales antes de publicar en el buscador.
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-[#E2EBE8] p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#60757D] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={verQuery}
                onChange={(e) => setVerQuery(e.target.value)}
                placeholder="Buscar por nombre, clínica, cédula o zona..."
                className="w-full min-h-[40px] pl-10 pr-3 rounded-xl border border-[#DCE7E3] text-sm focus:outline-none focus:ring-2 focus:ring-[#00796B]/30"
              />
            </div>
            <select
              value={verStatusFilter}
              onChange={(e) => setVerStatusFilter(e.target.value as 'all' | VerificationStatus)}
              className="min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm bg-white"
            >
              <option value="all">Todos los estados</option>
              <option value="pending">En revisión</option>
              <option value="verified">Verificados</option>
              <option value="rejected">Con observaciones</option>
              <option value="suspended">Suspendidos</option>
            </select>
          </div>

          {filteredVets.length === 0 ? (
            <EmptyState
              icon={<ShieldCheck className="w-8 h-8" />}
              title="Sin perfiles que coincidan"
              description="Ajusta el filtro o espera a que un médico veterinario registre su perfil y cédula profesional."
            />
          ) : (
            <div className="space-y-4">
              {filteredVets.map((vet) => {
                const statusMeta = VERIFICATION_LABELS[vet.verificationStatus];
                return (
                  <div
                    key={vet.id}
                    className="rounded-2xl bg-white border border-[#E2EBE8] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                  >
                    <div className="flex items-start gap-4 min-w-0">
                      <SafeImage
                        src={vet.photoUrl}
                        alt={vet.name}
                        kind="vet"
                        className="w-14 h-14 rounded-xl shrink-0"
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <h3 className="font-display text-base font-bold text-[#102026]">
                            {vet.name}
                          </h3>
                          <span aria-hidden="true" className="text-[#CBD9D4]">·</span>
                          <span className={`text-xs font-semibold ${statusMeta.color}`}>
                            {statusMeta.label}
                          </span>
                        </div>
                        <p className="text-sm text-[#3B5158]">
                          {vet.clinicName} · {vet.zone}, {vet.city}
                        </p>
                        <p className="text-xs text-[#52676F] tabular-nums">
                          Cédula: <span className="font-mono text-[#102026]">{vet.licenseNumber}</span>{' '}
                          · Documento: {vet.legalDocName}
                        </p>
                        {vet.rejectionReason && (
                          <p className="text-xs text-[#DC2626]">
                            Observaciones: {vet.rejectionReason}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {vet.verificationStatus !== 'verified' && (
                        <button
                          type="button"
                          onClick={() => setVetVerification(vet.id, 'verified')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-[#00796B] text-white text-xs sm:text-sm font-semibold hover:bg-[#006357] cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                          Aprobar y publicar
                        </button>
                      )}
                      {vet.verificationStatus !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => {
                            setRejectingVet(vet);
                            setRejectReason(vet.rejectionReason || '');
                          }}
                          className="px-3.5 py-2 min-h-[38px] rounded-xl border border-[#DCE7E3] text-xs sm:text-sm font-medium text-[#3B5158] hover:border-[#DC2626] hover:text-[#DC2626] cursor-pointer"
                        >
                          Observaciones
                        </button>
                      )}
                      {vet.verificationStatus !== 'suspended' && (
                        <button
                          type="button"
                          onClick={() => setVetVerification(vet.id, 'suspended', 'Cuenta suspendida por administración')}
                          className="px-3.5 py-2 min-h-[38px] rounded-xl text-xs sm:text-sm font-medium text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                        >
                          Suspender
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

      {activeTab === 'plans' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#102026]">
                Gestión de planes y cobros
              </h1>
              <p className="mt-1 text-sm text-[#52676F]">
                Administra membresías mensuales y anuales, comisiones por cita y facturación de la plataforma.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNewPlanModal(true)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#00796B] text-white text-sm font-semibold hover:bg-[#006357] cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              Nuevo plan
            </button>
          </div>

          {state.plans.length === 0 ? (
            <EmptyState
              icon={<CreditCard className="w-8 h-8" />}
              title="Sin planes configurados"
              description="Crea el primer plan de suscripción para tus veterinarios y clínicas."
              actionLabel="Crear plan"
              onAction={() => setShowNewPlanModal(true)}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {state.plans.map((plan) => (
                <div
                  key={plan.id}
                  className={`rounded-2xl bg-white border p-5 flex flex-col justify-between gap-4 ${
                    plan.active ? 'border-[#E2EBE8]' : 'border-dashed border-[#CBD9D4] opacity-75'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-[#52676F]">{plan.audience}</p>
                      <span className={`text-[11px] font-semibold ${plan.active ? 'text-[#15803D]' : 'text-[#60757D]'}`}>
                        {plan.active ? 'Activo' : 'Oculto'}
                      </span>
                    </div>
                    <h3 className="mt-1 font-display text-lg font-bold text-[#102026]">
                      {plan.name}
                    </h3>
                    <div className="mt-3 flex items-baseline gap-1">
                      <span className="font-display text-2xl font-bold text-[#102026] tabular-nums">
                        {formatCurrency(plan.monthlyPrice)}
                      </span>
                      <span className="text-xs text-[#52676F]">/ mes</span>
                    </div>
                    <p className="mt-1 text-xs text-[#52676F] tabular-nums">
                      Anual: {formatCurrency(plan.annualPrice)} · Comisión: {plan.commissionPct}%
                    </p>
                    <ul className="mt-4 space-y-1.5 text-xs text-[#3B5158]">
                      {plan.features.map((f, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <Check className="w-3.5 h-3.5 text-[#00796B] shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEditPlan(plan.id)}
                      className="flex-1 py-2 min-h-[38px] rounded-xl border border-[#DCE7E3] text-xs font-medium text-[#102026] hover:bg-[#F6F9F8] cursor-pointer"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => togglePlanActive(plan.id)}
                      className="px-3 py-2 min-h-[38px] rounded-xl border border-[#DCE7E3] text-xs font-medium text-[#52676F] hover:text-[#102026] cursor-pointer"
                    >
                      {plan.active ? 'Desactivar' : 'Activar'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-2xl bg-white border border-[#E2EBE8] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2EBE8] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-display text-base font-bold text-[#102026]">Facturación y comisiones</h2>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={invoiceTypeFilter}
                  onChange={(e) => setInvoiceTypeFilter(e.target.value as 'all' | Invoice['type'])}
                  className="min-h-[36px] px-3 rounded-xl border border-[#DCE7E3] text-xs bg-white text-[#102026]"
                  aria-label="Filtrar por tipo de movimiento"
                >
                  <option value="all">Todos los tipos</option>
                  <option value="subscription">Suscripción</option>
                  <option value="commission">Comisión</option>
                  <option value="consultation">Consulta</option>
                </select>
                <select
                  value={invoiceStatusFilter}
                  onChange={(e) => setInvoiceStatusFilter(e.target.value as 'all' | Invoice['status'])}
                  className="min-h-[36px] px-3 rounded-xl border border-[#DCE7E3] text-xs bg-white text-[#102026]"
                  aria-label="Filtrar por estado de pago"
                >
                  <option value="all">Todos los estados</option>
                  <option value="paid">Pagado</option>
                  <option value="pending">Pendiente</option>
                </select>
              </div>
            </div>
            {state.invoices.length === 0 ? (
              <p className="px-5 py-8 text-sm text-[#52676F] text-center">
                No hay movimientos de facturación registrados.
              </p>
            ) : filteredInvoices.length === 0 ? (
              <p className="px-5 py-8 text-sm text-[#52676F] text-center">
                No hay facturas que coincidan con los filtros seleccionados.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#EEF3F1] text-xs text-[#52676F]">
                      <th className="py-3 px-5 font-medium">Fecha</th>
                      <th className="py-3 px-4 font-medium">Médico / Clínica</th>
                      <th className="py-3 px-4 font-medium">Concepto</th>
                      <th className="py-3 px-4 font-medium">Estado</th>
                      <th className="py-3 px-4 font-medium text-right">Monto</th>
                      <th className="py-3 px-5 font-medium text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredInvoices.map((inv) => (
                      <tr key={inv.id} className="border-b border-[#EEF3F1] last:border-b-0 hover:bg-[#F9FBFA]">
                        <td className="py-3 px-5 text-xs text-[#52676F] tabular-nums whitespace-nowrap">
                          {formatShortDate(inv.date)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#102026]">{inv.vetName}</div>
                          <div className="text-xs text-[#52676F]">{inv.clinicName}</div>
                        </td>
                        <td className="py-3 px-4 text-[#3B5158]">{inv.concept}</td>
                        <td className={`py-3 px-4 text-xs font-semibold ${inv.status === 'paid' ? 'text-[#15803D]' : 'text-[#B45309]'}`}>
                          {inv.status === 'paid' ? 'Pagado' : 'Pendiente'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-[#102026]">
                          {formatCurrency(inv.amount)}
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => toggleInvoiceStatus(inv.id, inv.status === 'paid' ? 'pending' : 'paid')}
                            className="px-2.5 py-1.5 rounded-lg border border-[#DCE7E3] text-xs font-medium text-[#00796B] hover:bg-[#EFFAF8] cursor-pointer"
                          >
                            {inv.status === 'paid' ? 'Marcar pendiente' : 'Marcar pagada'}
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

      {activeTab === 'catalog' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#102026]">
              Catálogo de especialidades y servicios
            </h1>
            <p className="mt-1 text-sm text-[#52676F]">
              Los filtros activos aquí aparecen automáticamente en el buscador de dueños de mascota.
            </p>
          </div>

          <form
            onSubmit={handleAddSpec}
            className="rounded-2xl bg-white border border-[#E2EBE8] p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          >
            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-[#52676F] mb-1">Nombre del servicio</label>
              <input
                type="text"
                required
                value={newSpecName}
                onChange={(e) => setNewSpecName(e.target.value)}
                placeholder="Ej. Cardiología veterinaria"
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm focus:outline-none focus:ring-2 focus:ring-[#00796B]/30 focus:border-[#00796B]"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-[#52676F] mb-1">Categoría</label>
              <select
                value={newSpecCat}
                onChange={(e) => setNewSpecCat(e.target.value as Specialty['category'])}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#00796B]/30 focus:border-[#00796B]"
              >
                <option value="consulta">Consulta</option>
                <option value="prevencion">Prevención</option>
                <option value="especialidad">Especialidad</option>
                <option value="urgencias">Urgencias</option>
                <option value="bienestar">Bienestar</option>
              </select>
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-[#52676F] mb-1">Descripción breve</label>
              <input
                type="text"
                value={newSpecDesc}
                onChange={(e) => setNewSpecDesc(e.target.value)}
                placeholder="Detalle para el catálogo"
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm focus:outline-none focus:ring-2 focus:ring-[#00796B]/30 focus:border-[#00796B]"
              />
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-[#00796B] text-white text-sm font-semibold hover:bg-[#006357] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Agregar
              </button>
            </div>
          </form>

          {state.specialties.length === 0 ? (
            <EmptyState
              icon={<Tag className="w-8 h-8" />}
              title="Catálogo vacío"
              description="Agrega tu primera especialidad o servicio arriba para habilitar filtros en el buscador."
            />
          ) : (
            <div className="rounded-2xl bg-white border border-[#E2EBE8] overflow-hidden">
              <div className="divide-y divide-[#EEF3F1]">
                {state.specialties.map((spec) => (
                  <div
                    key={spec.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-semibold text-[#102026]">{spec.name}</span>
                        <span aria-hidden="true" className="text-[#CBD9D4]">·</span>
                        <span className="text-xs text-[#52676F] capitalize">{spec.category}</span>
                      </div>
                      <p className="text-xs text-[#52676F] mt-0.5">{spec.description}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditSpec(spec)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[34px] rounded-lg border border-[#DCE7E3] text-xs font-medium text-[#3B5158] hover:text-[#102026] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSpecialty(spec.id)}
                        className={`px-3 py-1.5 min-h-[34px] rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                          spec.active
                            ? 'border-[#BFE3DB] text-[#00796B] bg-[#EFFAF8]'
                            : 'border-[#DCE7E3] text-[#60757D] bg-[#F6F9F8]'
                        }`}
                      >
                        {spec.active ? 'Activo' : 'Inactivo'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'moderation' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#102026]">
              Moderación de reseñas y soporte
            </h1>
            <p className="mt-1 text-sm text-[#52676F]">
              Al aprobar u ocultar reseñas, el promedio público del veterinario se recalcula automáticamente.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-3">
              <h2 className="font-display text-base font-bold text-[#102026]">Reseñas reportadas y recientes</h2>
              {state.reviews.length === 0 ? (
                <EmptyState
                  icon={<MessageSquareWarning className="w-8 h-8" />}
                  title="Sin reseñas para moderar"
                  description="Las calificaciones publicadas por dueños de mascota aparecerán aquí."
                />
              ) : (
                state.reviews.map((rev) => (
                  <div key={rev.id} className="rounded-2xl bg-white border border-[#E2EBE8] p-5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-sm">
                        <span className="font-semibold text-[#102026]">{rev.ownerName}</span>
                        <span aria-hidden="true" className="mx-2 text-[#CBD9D4]">·</span>
                        <span className="text-[#52676F]">{rev.vetName}</span>
                        <span aria-hidden="true" className="mx-2 text-[#CBD9D4]">·</span>
                        <span className="font-mono tabular-nums text-[#102026]">{rev.rating}/5</span>
                      </div>
                      <span
                        className={`text-xs font-semibold ${
                          rev.status === 'published'
                            ? 'text-[#15803D]'
                            : rev.status === 'hidden'
                            ? 'text-[#60757D]'
                            : 'text-[#B45309]'
                        }`}
                      >
                        {rev.status === 'published'
                          ? 'Visible'
                          : rev.status === 'hidden'
                          ? 'Oculta'
                          : 'Reportada'}
                      </span>
                    </div>
                    <p className="text-sm text-[#3B5158] leading-relaxed">{rev.comment}</p>
                    {rev.reportReason && (
                      <p className="text-xs text-[#B45309]">Motivo de reporte: {rev.reportReason}</p>
                    )}
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => moderateReview(rev.id, 'published')}
                        className="px-3 py-1.5 rounded-lg border border-[#DCE7E3] text-xs font-semibold text-[#00796B] hover:bg-[#EFFAF8] cursor-pointer"
                      >
                        Aprobar / Publicar
                      </button>
                      <button
                        type="button"
                        onClick={() => moderateReview(rev.id, 'hidden')}
                        className="px-3 py-1.5 rounded-lg border border-[#DCE7E3] text-xs font-medium text-[#52676F] hover:text-[#DC2626] cursor-pointer"
                      >
                        Ocultar
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-3">
              <h2 className="font-display text-base font-bold text-[#102026]">Cuentas de clientes</h2>
              <div className="rounded-2xl bg-white border border-[#E2EBE8] divide-y divide-[#EEF3F1]">
                {state.owners.length === 0 ? (
                  <p className="p-5 text-sm text-[#52676F]">No hay cuentas de clientes registradas.</p>
                ) : (
                  state.owners.map((owner) => (
                    <div key={owner.id} className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#102026] truncate">{owner.name}</p>
                        <p className="text-xs text-[#52676F] truncate">{owner.email || owner.phone || 'Sin correo'}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleOwnerBlocked(owner.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer shrink-0 ${
                          owner.blocked
                            ? 'border-[#F5C6C6] text-[#DC2626] bg-[#FEF2F2]'
                            : 'border-[#DCE7E3] text-[#3B5158] hover:text-[#DC2626]'
                        }`}
                      >
                        {owner.blocked ? 'Bloqueada' : 'Bloquear'}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectingVet && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102026]/45 backdrop-blur-xs p-4"
          onClick={() => setRejectingVet(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-[#E2EBE8]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#102026]">
                Observaciones para {rejectingVet.name}
              </h3>
              <button type="button" onClick={() => setRejectingVet(null)} className="text-[#52676F] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Indica qué documento o dato requiere corrección..."
              className="mt-4 w-full p-3 rounded-xl border border-[#DCE7E3] text-sm focus:outline-none focus:ring-2 focus:ring-[#00796B]/30"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectingVet(null)}
                className="px-4 py-2 rounded-xl border border-[#DCE7E3] text-sm cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setVetVerification(rejectingVet.id, 'rejected', rejectReason.trim() || 'Documentación incompleta');
                  setRejectingVet(null);
                }}
                className="px-4 py-2 rounded-xl bg-[#DC2626] text-white text-sm font-semibold hover:bg-[#B91C1C] cursor-pointer"
              >
                Guardar observaciones
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Specialty Modal */}
      {editingSpec && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102026]/45 backdrop-blur-xs p-4"
          onClick={() => setEditingSpec(null)}
        >
          <form
            onSubmit={saveEditSpec}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-[#E2EBE8] space-y-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-base font-bold text-[#102026]">Editar especialidad</h3>
            <div>
              <label className="block text-xs text-[#52676F] mb-1">Nombre</label>
              <input
                required
                value={editSpecName}
                onChange={(e) => setEditSpecName(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#52676F] mb-1">Categoría</label>
              <select
                value={editSpecCat}
                onChange={(e) => setEditSpecCat(e.target.value as Specialty['category'])}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm bg-white"
              >
                <option value="consulta">Consulta</option>
                <option value="prevencion">Prevención</option>
                <option value="especialidad">Especialidad</option>
                <option value="urgencias">Urgencias</option>
                <option value="bienestar">Bienestar</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#52676F] mb-1">Descripción</label>
              <textarea
                rows={2}
                value={editSpecDesc}
                onChange={(e) => setEditSpecDesc(e.target.value)}
                className="w-full p-3 rounded-xl border border-[#DCE7E3] text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingSpec(null)} className="px-4 py-2 rounded-xl border border-[#DCE7E3] text-sm cursor-pointer">
                Cancelar
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#00796B] text-white text-sm font-semibold cursor-pointer">
                Guardar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Plan Modal */}
      {editingPlanId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102026]/45 backdrop-blur-xs p-4"
          onClick={() => setEditingPlanId(null)}
        >
          <form
            onSubmit={savePlanEdit}
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-[#E2EBE8] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-base font-bold text-[#102026]">Editar plan</h3>
            <div>
              <label className="block text-xs text-[#52676F] mb-1">Precio mensual (MXN)</label>
              <input type="number" value={planMonthly} onChange={(e) => setPlanMonthly(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs text-[#52676F] mb-1">Precio anual (MXN)</label>
              <input type="number" value={planAnnual} onChange={(e) => setPlanAnnual(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs text-[#52676F] mb-1">Comisión por cita (%)</label>
              <input type="number" value={planComm} onChange={(e) => setPlanComm(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm tabular-nums" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingPlanId(null)} className="px-4 py-2 rounded-xl border border-[#DCE7E3] text-sm cursor-pointer">
                Cancelar
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#00796B] text-white text-sm font-semibold cursor-pointer">
                Guardar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New Plan Modal */}
      {showNewPlanModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102026]/45 backdrop-blur-xs p-4"
          onClick={() => setShowNewPlanModal(false)}
        >
          <form
            onSubmit={handleCreatePlan}
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-[#E2EBE8] space-y-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-base font-bold text-[#102026]">Nuevo plan de suscripción</h3>
            <div>
              <label className="block text-xs text-[#52676F] mb-1">Nombre</label>
              <input required value={newPlanName} onChange={(e) => setNewPlanName(e.target.value)} placeholder="Ej. Hospital Premium" className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
            </div>
            <div>
              <label className="block text-xs text-[#52676F] mb-1">Dirigido a</label>
              <input value={newPlanAudience} onChange={(e) => setNewPlanAudience(e.target.value)} placeholder="Ej. Para clínicas medianas" className="w-full min-h-[40px] px-3 rounded-xl border border-[#DCE7E3] text-sm" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs text-[#52676F] mb-1">Mensual</label>
                <input type="number" value={newPlanMonthly} onChange={(e) => setNewPlanMonthly(e.target.value)} className="w-full min-h-[38px] px-2.5 rounded-xl border border-[#DCE7E3] text-xs tabular-nums" />
              </div>
              <div>
                <label className="block text-xs text-[#52676F] mb-1">Anual</label>
                <input type="number" value={newPlanAnnual} onChange={(e) => setNewPlanAnnual(e.target.value)} className="w-full min-h-[38px] px-2.5 rounded-xl border border-[#DCE7E3] text-xs tabular-nums" />
              </div>
              <div>
                <label className="block text-xs text-[#52676F] mb-1">Comisión %</label>
                <input type="number" value={newPlanComm} onChange={(e) => setNewPlanComm(e.target.value)} className="w-full min-h-[38px] px-2.5 rounded-xl border border-[#DCE7E3] text-xs tabular-nums" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowNewPlanModal(false)} className="px-4 py-2 rounded-xl border border-[#DCE7E3] text-sm cursor-pointer">
                Cancelar
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#00796B] text-white text-sm font-semibold cursor-pointer">
                Crear plan
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
