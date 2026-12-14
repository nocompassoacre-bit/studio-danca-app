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

  const swParams = new URLSearchParams({
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
  });

  await navigator.serviceWorker.register(`/sw.js?${swParams.toString()}`, {
    scope: '/',
  });

  // Garante que o Service Worker está ativo antes de subscrever no PushManager
  const registrationAtivo = await navigator.serviceWorker.ready;

  const token = await getToken(messaging, {
    vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
    serviceWorkerRegistration: registrationAtivo,
  });

  if (!token) {
    throw new Error('Não foi possível gerar o token do aparelho.');
  }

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
