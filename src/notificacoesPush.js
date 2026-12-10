import { getToken, onMessage } from 'firebase/messaging';
import { doc, setDoc } from 'firebase/firestore';
import { db, initMessaging } from './firebase';

export async function ativarNotificacoesPush({ user = null, userData = null } = {}) {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    throw new Error('Este navegador não suporta notificações push.');
  }

  const permissao = await Notification.requestPermission();
  if (permissao !== 'granted') {
    throw new Error('Permissão de notificação negada no navegador.');
  }

  const messaging = await initMessaging();
  if (!messaging) {
    throw new Error('Firebase Messaging não suportado neste dispositivo.');
  }

  const registration = await navigator.serviceWorker.register('/sw.js');
  const token = await getToken(messaging, {
    vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
    serviceWorkerRegistration: registration,
  });

  if (!token) {
    throw new Error('Não foi possível gerar o token do aparelho.');
  }

  // Mapeia os papéis do usuário para os grupos que api/enviar-push.js verifica
  const mapaPapeis = {
    aluno: 'alunos',
    bolsista: 'bolsistas',
    prof: 'professores',
    admin: 'coordenacao',
  };

  const rolesBrutos =
    Array.isArray(userData?.roles) && userData.roles.length > 0
      ? userData.roles
      : userData?.role
        ? [userData.role]
        : [];

  const papeisFormatados =
    rolesBrutos.length > 0
      ? rolesBrutos.map((r) => mapaPapeis[r] || r)
      : ['visitante'];

  await setDoc(
    doc(db, 'tokens_notificacao', token),
    {
      token,
      userId: user?.uid || null,
      nome: userData?.nome || 'Visitante',
      papeis: papeisFormatados,
      ativo: true,
      atualizadoEm: new Date().toISOString(),
    },
    { merge: true }
  );

  return token;
}

export async function escutarNotificacoesEmPrimeiroPlano(callback) {
  const messaging = await initMessaging();
  if (!messaging) return () => {};
  return onMessage(messaging, (payload) => {
    if (callback) callback(payload);
  });
}
