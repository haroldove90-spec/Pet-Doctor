import { Printer, X } from 'lucide-react';
import type { MedicalRecord } from '../types';
import { formatShortDate } from './labels';
import { PetDoctorLogo } from './PetDoctorLogo';

interface PrescriptionModalProps {
  record: MedicalRecord | null;
  onClose: () => void;
}

export function PrescriptionModal({ record, onClose }: PrescriptionModalProps) {
  if (!record) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#102026]/50 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-white shadow-xl border border-[#E2EBE8] overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="no-print flex items-center justify-between px-5 py-3.5 border-b border-[#E2EBE8] bg-[#F6F9F8]">
          <span className="text-sm font-semibold text-[#102026]">Receta Médica Veterinaria</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[36px] rounded-lg bg-[#00796B] text-white text-xs sm:text-sm font-semibold hover:bg-[#006357] cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#52676F] hover:bg-white cursor-pointer"
              aria-label="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Prescription Content */}
        <div className="print-modal-area p-6 sm:p-8 space-y-6 bg-white">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#E2EBE8]">
            <div>
              <PetDoctorLogo size={34} wordmarkSize="lg" />
              <p className="mt-2 text-sm font-semibold text-[#102026]">{record.clinicName}</p>
              <p className="text-xs text-[#52676F]">
                {record.vetName} · Céd. Prof. {record.licenseNumber}
              </p>
            </div>
            <div className="sm:text-right text-xs text-[#52676F] space-y-1">
              <p className="font-mono tabular-nums text-[#102026] font-semibold">
                Folio: {record.id.toUpperCase()}
              </p>
              <p className="tabular-nums">Fecha: {formatShortDate(record.date)}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3 border-b border-[#EEF3F1] text-sm">
            <div>
              <p className="text-xs text-[#52676F]">Paciente</p>
              <p className="font-semibold text-[#102026]">{record.petName}</p>
            </div>
            <div>
              <p className="text-xs text-[#52676F]">Peso</p>
              <p className="font-semibold text-[#102026] tabular-nums">{record.weightKg} kg</p>
            </div>
            <div>
              <p className="text-xs text-[#52676F]">Temperatura</p>
              <p className="font-semibold text-[#102026] tabular-nums">
                {record.temperatureC ? `${record.temperatureC} °C` : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#52676F]">Próxima revisión</p>
              <p className="font-semibold text-[#102026] tabular-nums">
                {record.nextFollowUpDate ? formatShortDate(record.nextFollowUpDate) : 'Según evolución'}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="font-display text-sm font-semibold text-[#102026]">Diagnóstico</h4>
            <p className="text-sm text-[#3B5158] leading-relaxed">{record.diagnosis}</p>
            {record.symptoms && (
              <p className="text-xs text-[#52676F]">Motivo / signos: {record.symptoms}</p>
            )}
          </div>

          <div className="space-y-3">
            <h4 className="font-display text-sm font-semibold text-[#102026]">Tratamiento e indicaciones</h4>
            {record.prescription.length === 0 ? (
              <p className="text-sm text-[#52676F]">Sin medicamentos prescritos.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-[#DCE7E3] text-xs text-[#52676F]">
                      <th className="py-2 pr-3 font-medium">Medicamento</th>
                      <th className="py-2 pr-3 font-medium">Dosis</th>
                      <th className="py-2 pr-3 font-medium">Frecuencia</th>
                      <th className="py-2 font-medium">Duración</th>
                    </tr>
                  </thead>
                  <tbody>
                    {record.prescription.map((item, idx) => (
                      <tr key={idx} className="border-b border-[#EEF3F1]">
                        <td className="py-2.5 pr-3 font-medium text-[#102026]">{item.medication}</td>
                        <td className="py-2.5 pr-3 text-[#3B5158]">{item.dose}</td>
                        <td className="py-2.5 pr-3 text-[#3B5158]">{item.frequency}</td>
                        <td className="py-2.5 text-[#3B5158]">{item.duration}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {record.vaccinesApplied && record.vaccinesApplied.length > 0 && (
            <div className="text-xs text-[#3B5158] pt-2">
              <strong className="text-[#102026]">Vacunas aplicadas en esta visita:</strong>{' '}
              {record.vaccinesApplied.join(', ')}
            </div>
          )}

          {record.notes && (
            <div className="rounded-xl bg-[#F6F9F8] p-4 text-sm text-[#3B5158] border border-[#E2EBE8]">
              <strong className="text-[#102026]">Recomendaciones adicionales:</strong> {record.notes}
            </div>
          )}

          <div className="pt-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-t border-[#EEF3F1]">
            <p className="text-xs text-[#60757D]">
              Documento digital emitido mediante Pet Doctor. Conserve esta receta para seguimiento clínico.
            </p>
            <div className="sm:text-center min-w-[200px]">
              <div className="border-b border-[#102026]/40 h-8 mb-1" />
              <p className="text-xs font-semibold text-[#102026]">{record.vetName}</p>
              <p className="text-[11px] text-[#52676F]">Firma y cédula {record.licenseNumber}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
