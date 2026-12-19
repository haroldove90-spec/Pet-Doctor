import { AlertTriangle, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { isSupabaseConfigured } from '../lib/supabaseAdapter';
import { usePetDoctor } from '../store/PetDoctorContext';

interface ClearDataModalProps {
  open: boolean;
  onClose: () => void;
}

export function ClearDataModal({ open, onClose }: ClearDataModalProps) {
  const { clearAllSampleData } = usePetDoctor();
  const [working, setWorking] = useState(false);
  const supaReady = isSupabaseConfigured();

  if (!open) return null;

  const handleConfirm = async () => {
    setWorking(true);
    try {
      await clearAllSampleData();
      onClose();
    } finally {
      setWorking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#102026]/45 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-[#E2EBE8]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5 text-[#DC2626]">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <h3 className="font-display text-lg font-bold text-[#102026]">
              Borrar datos de muestra
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#52676F] hover:bg-[#F1F6F4] cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="mt-3 text-sm text-[#3B5158] leading-relaxed">
          Esta acción eliminará todos los registros actuales del sistema (veterinarios, mascotas,
          citas, expedientes, reseñas, facturas, recordatorios y mensajes).
        </p>

        <div className="mt-4 rounded-xl bg-[#F6F9F8] p-3.5 border border-[#E2EBE8] text-xs text-[#3B5158] space-y-1.5">
          <p>
            <strong className="text-[#102026]">Persistencia local:</strong> se activará un bloqueo
            en este navegador para que los datos de muestra no vuelvan a aparecer al recargar.
          </p>
          <p>
            <strong className="text-[#102026]">Supabase:</strong>{' '}
            {supaReady
              ? 'conectado; también se solicitará el borrado de los registros en tus tablas configuradas.'
              : 'cuando configures VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY, este botón borrará también los registros en Supabase.'}
          </p>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={working}
            className="px-4 py-2 min-h-[40px] rounded-xl border border-[#DCE7E3] text-sm font-medium text-[#102026] hover:bg-[#F6F9F8] cursor-pointer disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={working}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-xl bg-[#DC2626] text-white text-sm font-semibold hover:bg-[#B91C1C] transition-colors cursor-pointer disabled:opacity-60"
          >
            <Trash2 className="w-4 h-4" />
            <span>{working ? 'Borrando...' : 'Confirmar borrado'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
