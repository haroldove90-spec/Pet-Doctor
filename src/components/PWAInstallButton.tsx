import { Download, Share, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { PetDoctorLogo } from './PetDoctorLogo';

interface PWAInstallButtonProps {
  compact?: boolean;
  fullWidth?: boolean;
}

export function PWAInstallButton({ compact = false, fullWidth = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 rounded-lg bg-[#00796B] text-white font-medium text-xs sm:text-sm hover:bg-[#006357] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00796B] focus-visible:ring-offset-1 ${
          compact ? 'px-2.5 sm:px-3 py-2 min-h-[38px]' : 'px-3.5 py-2 min-h-[40px]'
        } ${fullWidth ? 'w-full' : ''}`}
        title="Instalar Pet Doctor"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>Instalar</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#102026]/45 backdrop-blur-xs p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-[#E2EBE8]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <PetDoctorLogo size={36} wordmarkSize="md" />
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#52676F] hover:bg-[#F1F6F4] cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <h3 className="mt-5 font-display text-lg font-bold text-[#102026]">
              Instalar Pet Doctor en tu dispositivo
            </h3>

            <div className="mt-4 space-y-4 text-sm text-[#3B5158]">
              {isIOS ? (
                <div className="rounded-xl bg-[#F6F9F8] p-4 border border-[#E2EBE8] space-y-2.5">
                  <div className="flex items-center gap-2 font-semibold text-[#102026]">
                    <Share className="w-4 h-4 text-[#00796B]" />
                    <span>iPhone / iPad (Safari)</span>
                  </div>
                  <p>1. Toca el botón <strong>Compartir</strong> en la barra inferior de Safari.</p>
                  <p>2. Desplázate y elige <strong>Agregar a pantalla de inicio</strong>.</p>
                  <p>3. Confirma tocando <strong>Agregar</strong>.</p>
                </div>
              ) : (
                <>
                  <div className="rounded-xl bg-[#F6F9F8] p-4 border border-[#E2EBE8] space-y-1.5">
                    <div className="flex items-center gap-2 font-semibold text-[#102026]">
                      <Smartphone className="w-4 h-4 text-[#00796B]" />
                      <span>Android / Chrome / Edge</span>
                    </div>
                    <p>Abre el menú del navegador (tres puntos) y selecciona <strong>Instalar aplicación</strong> o <strong>Agregar a pantalla principal</strong>.</p>
                  </div>
                  <div className="rounded-xl bg-[#F6F9F8] p-4 border border-[#E2EBE8] space-y-1.5">
                    <div className="flex items-center gap-2 font-semibold text-[#102026]">
                      <Share className="w-4 h-4 text-[#00796B]" />
                      <span>iOS (Safari)</span>
                    </div>
                    <p>Toca <strong>Compartir</strong> y después <strong>Agregar a pantalla de inicio</strong>.</p>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[42px] rounded-xl bg-[#00796B] text-white text-sm font-semibold hover:bg-[#006357] transition-colors cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
}
