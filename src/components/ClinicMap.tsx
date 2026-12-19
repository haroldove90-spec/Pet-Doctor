import { MapPin, Navigation } from 'lucide-react';
import type { VetProfile } from '../types';
import { formatCurrency } from './labels';

interface ClinicMapProps {
  vets: VetProfile[];
  selectedVetId?: string | null;
  onSelectVet: (vet: VetProfile) => void;
}

export function ClinicMap({ vets, selectedVetId, onSelectVet }: ClinicMapProps) {
  return (
    <div className="relative w-full h-[300px] sm:h-[360px] rounded-2xl overflow-hidden bg-[#EAF2EF] border border-[#D7E4E0]">
      {/* Stylized street grid SVG */}
      <svg
        className="w-full h-full"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <rect width="100" height="100" fill="#ECF3F1" />
        {/* Parks */}
        <rect x="8" y="14" width="16" height="14" rx="2" fill="#D4E8DF" />
        <rect x="74" y="18" width="18" height="20" rx="2" fill="#D4E8DF" />
        <rect x="14" y="64" width="14" height="18" rx="2" fill="#D4E8DF" />
        {/* Minor streets */}
        <g stroke="#FFFFFF" strokeWidth="0.9">
          <line x1="0" y1="20" x2="100" y2="20" />
          <line x1="0" y1="35" x2="100" y2="35" />
          <line x1="0" y1="52" x2="100" y2="52" />
          <line x1="0" y1="70" x2="100" y2="70" />
          <line x1="0" y1="86" x2="100" y2="86" />
          <line x1="18" y1="0" x2="18" y2="100" />
          <line x1="36" y1="0" x2="36" y2="100" />
          <line x1="56" y1="0" x2="56" y2="100" />
          <line x1="76" y1="0" x2="76" y2="100" />
        </g>
        {/* Major avenues */}
        <g stroke="#FFFFFF" strokeWidth="2.1">
          <line x1="0" y1="44" x2="100" y2="44" />
          <line x1="46" y1="0" x2="46" y2="100" />
          <line x1="12" y1="100" x2="88" y2="0" />
        </g>
        {/* Subtle zone labels */}
        <text x="10" y="11" fill="#5D7B75" fontSize="2.8" fontFamily="DM Sans, sans-serif">
          Condesa
        </text>
        <text x="48" y="29" fill="#5D7B75" fontSize="2.8" fontFamily="DM Sans, sans-serif">
          Roma Norte
        </text>
        <text x="68" y="59" fill="#5D7B75" fontSize="2.8" fontFamily="DM Sans, sans-serif">
          Narvarte
        </text>
        <text x="27" y="88" fill="#5D7B75" fontSize="2.8" fontFamily="DM Sans, sans-serif">
          Coyoacán
        </text>
      </svg>

      {/* User reference point */}
      <div
        className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
        style={{ left: '50%', top: '48%' }}
        title="Tu ubicación aproximada"
      >
        <span className="flex items-center justify-center w-6 h-6 rounded-full bg-[#0284C7]/20">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7] border-2 border-white shadow" />
        </span>
      </div>

      {/* Clinic markers */}
      {vets.map((vet) => {
        const selected = selectedVetId === vet.id;
        const minPrice = vet.services.length > 0 ? Math.min(...vet.services.map((s) => s.price)) : 0;
        return (
          <button
            key={vet.id}
            type="button"
            onClick={() => onSelectVet(vet)}
            className="absolute -translate-x-1/2 -translate-y-full group cursor-pointer focus-visible:outline-none"
            style={{ left: `${vet.mapX}%`, top: `${vet.mapY}%` }}
            title={`${vet.name} · ${vet.zone}`}
          >
            <span
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold shadow-sm border transition-all whitespace-nowrap ${
                selected
                  ? 'bg-[#102026] text-white border-[#102026] scale-105'
                  : vet.is24Hours
                  ? 'bg-[#DC2626] text-white border-[#B91C1C]'
                  : 'bg-white text-[#102026] border-[#CBD9D4] hover:border-[#00796B]'
              }`}
            >
              <MapPin className="w-3 h-3 shrink-0" />
              <span className="tabular-nums">{minPrice > 0 ? formatCurrency(minPrice) : vet.zone}</span>
              {vet.is24Hours && <span className="font-mono text-[10px] opacity-90">24h</span>}
            </span>
          </button>
        );
      })}

      {/* Legend */}
      <div className="absolute bottom-3 left-3 bg-white/95 backdrop-blur-xs rounded-lg border border-[#E2EBE8] px-3 py-1.5 flex items-center gap-3 text-[11px] text-[#3B5158]">
        <span className="inline-flex items-center gap-1">
          <Navigation className="w-3 h-3 text-[#0284C7]" />
          Tu zona
        </span>
        <span aria-hidden="true">·</span>
        <span className="text-[#DC2626] font-medium">Rojo: Urgencias 24 h</span>
        <span aria-hidden="true">·</span>
        <span>Blanco: Consulta regular</span>
      </div>
    </div>
  );
}
