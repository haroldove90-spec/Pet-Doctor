import { useEffect, useState } from 'react';
import { PetDoctorLogo } from './PetDoctorLogo';

interface SplashScreenProps {
  onFinish: () => void;
}

export function SplashScreen({ onFinish }: SplashScreenProps) {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => setFading(true), 1250);
    const t2 = window.setTimeout(onFinish, 1650);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [onFinish]);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#F6F9F8] transition-opacity duration-300 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      aria-label="Cargando Pet Doctor"
    >
      <div className="animate-splash-in flex flex-col items-center">
        <PetDoctorLogo size={108} showWordmark={false} />
        <div className="mt-5 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#102026]">
          Pet <span className="text-[#00796B]">Doctor</span>
        </div>
        <div className="mt-8 h-1 w-36 overflow-hidden rounded-full bg-[#DCE8E4]">
          <div className="h-full w-full bg-[#00796B] animate-splash-progress" />
        </div>
      </div>
    </div>
  );
}
