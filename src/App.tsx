import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { RoleSelector } from './components/RoleSelector';
import { SplashScreen } from './components/SplashScreen';
import { AdminDashboard } from './roles/AdminDashboard';
import { OwnerDashboard } from './roles/OwnerDashboard';
import { ReceptionDashboard } from './roles/ReceptionDashboard';
import { VetDashboard } from './roles/VetDashboard';
import { PetDoctorProvider } from './store/PetDoctorContext';
import type { UserRole } from './types';

function PetDoctorApp() {
  const [showSplash, setShowSplash] = useState(true);
  const [activeRole, setActiveRole] = useState<UserRole | null>(null);

  useEffect(() => {
    registerSW({ immediate: true });
  }, []);

  if (showSplash) {
    return <SplashScreen onFinish={() => setShowSplash(false)} />;
  }

  if (!activeRole) {
    return <RoleSelector onSelectRole={setActiveRole} />;
  }

  if (activeRole === 'admin') {
    return <AdminDashboard onLogout={() => setActiveRole(null)} />;
  }

  if (activeRole === 'owner') {
    return <OwnerDashboard onLogout={() => setActiveRole(null)} />;
  }

  if (activeRole === 'vet') {
    return <VetDashboard onLogout={() => setActiveRole(null)} />;
  }

  return <ReceptionDashboard onLogout={() => setActiveRole(null)} />;
}

export default function App() {
  return (
    <PetDoctorProvider>
      <PetDoctorApp />
    </PetDoctorProvider>
  );
}
