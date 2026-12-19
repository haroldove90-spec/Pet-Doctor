import { Mic, MicOff, PhoneOff, Send, Video, VideoOff, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { usePetDoctor } from '../store/PetDoctorContext';
import type { Appointment } from '../types';

interface VideoChatModalProps {
  appointment: Appointment | null;
  senderRole: 'owner' | 'vet';
  initialMode?: 'chat' | 'video';
  onClose: () => void;
}

export function VideoChatModal({
  appointment,
  senderRole,
  initialMode = 'chat',
  onClose,
}: VideoChatModalProps) {
  const { state, sendChatMessage } = usePetDoctor();
  const [mode, setMode] = useState<'chat' | 'video'>(initialMode);
  const [text, setText] = useState('');
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    setMode(initialMode);
    setSeconds(0);
  }, [initialMode, appointment?.id]);

  useEffect(() => {
    if (mode !== 'video') {
      setSeconds(0);
      return;
    }
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [mode, appointment?.id]);

  if (!appointment) return null;

  const thread = state.messages.filter((m) => m.appointmentId === appointment.id);
  const senderName = senderRole === 'owner' ? appointment.ownerName : appointment.vetName;
  const peerName = senderRole === 'owner' ? appointment.vetName : appointment.ownerName;

  const mins = String(Math.floor(seconds / 60)).padStart(2, '0');
  const secs = String(seconds % 60).padStart(2, '0');

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    sendChatMessage({
      appointmentId: appointment.id,
      vetId: appointment.vetId,
      ownerName: appointment.ownerName,
      senderRole,
      senderName,
      text: text.trim(),
    });
    setText('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#102026]/50 backdrop-blur-xs p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl h-[540px] max-h-[90dvh] rounded-2xl bg-white shadow-xl border border-[#E2EBE8] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#E2EBE8]">
          <div className="min-w-0">
            <h3 className="font-display text-sm sm:text-base font-bold text-[#102026] truncate">
              {peerName}
            </h3>
            <p className="text-xs text-[#52676F] truncate">
              {appointment.petName} · {appointment.serviceName}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center gap-0.5 p-0.5 bg-[#F1F6F4] rounded-lg">
              <button
                type="button"
                onClick={() => setMode('chat')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  mode === 'chat' ? 'bg-white text-[#102026] shadow-xs' : 'text-[#52676F]'
                }`}
              >
                Chat
              </button>
              <button
                type="button"
                onClick={() => setMode('video')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  mode === 'video' ? 'bg-white text-[#00796B] shadow-xs' : 'text-[#52676F]'
                }`}
              >
                Video
              </button>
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
        </div>

        {mode === 'video' ? (
          <div className="flex-1 flex flex-col justify-between bg-[#0E1E24] text-white p-5">
            <div className="flex items-center justify-between text-xs text-white/80">
              <span>Sala de videoconsulta Pet Doctor</span>
              <span className="font-mono tabular-nums">
                {mins}:{secs}
              </span>
            </div>

            <div className="flex flex-col items-center justify-center text-center my-auto gap-3">
              <div className="w-24 h-24 rounded-full bg-[#00796B]/30 border border-[#00796B]/60 flex items-center justify-center font-display text-2xl font-bold">
                {peerName
                  .replace(/^(Dra?\.\s*)/i, '')
                  .split(' ')
                  .slice(0, 2)
                  .map((s) => s[0])
                  .join('')}
              </div>
              <p className="font-display text-lg font-semibold">{peerName}</p>
              <p className="text-xs text-white/70">
                {camOn ? 'Cámara activa en sesión de seguimiento' : 'Cámara pausada'} ·{' '}
                {micOn ? 'Audio activo' : 'Micrófono silenciado'}
              </p>
            </div>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setMicOn((v) => !v)}
                className={`w-12 h-12 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                  micOn ? 'bg-white/15 hover:bg-white/25' : 'bg-[#DC2626]'
                }`}
                aria-label="Micrófono"
              >
                {micOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
              </button>
              <button
                type="button"
                onClick={() => setCamOn((v) => !v)}
                className={`w-12 h-12 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                  camOn ? 'bg-white/15 hover:bg-white/25' : 'bg-[#DC2626]'
                }`}
                aria-label="Cámara"
              >
                {camOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
              </button>
              <button
                type="button"
                onClick={() => setMode('chat')}
                className="w-12 h-12 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] flex items-center justify-center cursor-pointer"
                aria-label="Finalizar videollamada"
              >
                <PhoneOff className="w-5 h-5" />
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F6F9F8]">
              {thread.length === 0 ? (
                <p className="text-xs text-[#52676F] text-center py-8">
                  Aún no hay mensajes en esta consulta. Escribe para iniciar seguimiento.
                </p>
              ) : (
                thread.map((msg) => {
                  const mine = msg.senderRole === senderRole;
                  return (
                    <div key={msg.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                      <div
                        className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                          mine
                            ? 'bg-[#00796B] text-white'
                            : 'bg-white text-[#102026] border border-[#E2EBE8]'
                        }`}
                      >
                        {msg.text}
                      </div>
                      <span className="mt-1 text-[11px] text-[#60757D] tabular-nums">
                        {msg.senderName} · {msg.timestamp}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
            <form onSubmit={handleSend} className="p-3 border-t border-[#E2EBE8] bg-white flex gap-2">
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Escribe un mensaje de seguimiento..."
                className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-[#DCE7E3] text-sm focus:outline-none focus:ring-2 focus:ring-[#00796B]/30 focus:border-[#00796B]"
              />
              <button
                type="submit"
                className="min-w-[42px] min-h-[42px] rounded-xl bg-[#00796B] text-white flex items-center justify-center hover:bg-[#006357] cursor-pointer"
                aria-label="Enviar"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
