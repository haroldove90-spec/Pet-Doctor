import { ClipboardCheck, PawPrint, ShieldCheck, Stethoscope } from 'lucide-react';
import type { UserRole } from '../types';
import { PetDoctorLogo } from './PetDoctorLogo';

interface RoleSelectorProps {
  onSelectRole: (role: UserRole) => void;
}

const ROLE_CARDS: { role: UserRole; label: string; icon: typeof ShieldCheck }[] = [
  {
    role: 'admin',
    label: 'Administrador',
    icon: ShieldCheck,
  },
  {
    role: 'owner',
    label: 'Dueño de Mascota',
    icon: PawPrint,
  },
  {
    role: 'vet',
    label: 'Médico Veterinario',
    icon: Stethoscope,
  },
  {
    role: 'reception',
    label: 'Recepción de Clínica',
    icon: ClipboardCheck,
  },
];

/**
 * Clean header-less start screen: strictly unencapsulated Pet Doctor logo
 * and a 2-column mobile / 4-column desktop grid showing only role name and icon.
 */
export function RoleSelector({ onSelectRole }: RoleSelectorProps) {
  return (
    <main className="min-h-dvh w-full bg-[#F6F9F8] flex flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-5xl flex flex-col items-center">
        <div className="mb-12 sm:mb-14 flex flex-col items-center">
          <PetDoctorLogo size={84} showWordmark={false} />
          <h1 className="mt-4 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#102026]">
            Pet <span className="text-[#00796B]">Doctor</span>
          </h1>
        </div>

        <div className="w-full grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {ROLE_CARDS.map(({ role, label, icon: Icon }) => (
            <button
              key={role}
              type="button"
              onClick={() => onSelectRole(role)}
              className="group min-h-[164px] sm:min-h-[192px] flex flex-col items-center justify-center gap-4 rounded-2xl bg-white border border-[#DCE7E3] px-4 py-8 text-center transition-all duration-150 hover:border-[#00796B] hover:shadow-md hover:shadow-[#00796B]/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00796B] focus-visible:ring-offset-2 active:scale-[0.98] cursor-pointer"
            >
              <Icon
                className="w-10 h-10 sm:w-11 sm:h-11 text-[#00796B] transition-transform duration-150 group-hover:scale-105"
                strokeWidth={1.75}
              />
              <span className="font-display text-sm sm:text-base font-semibold text-[#102026] leading-snug text-balance">
                {label}
              </span>
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}
