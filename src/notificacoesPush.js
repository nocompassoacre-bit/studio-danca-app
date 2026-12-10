import { getToken, onMessage } from 'firebase/messaging';
import { doc, setDoc } from 'firebase/firestore';
import { db, initMessaging } from './firebase';

export async function ativarNotificacoesPush({ user = null, userData = null } = {}) {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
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

  // Mapeia o papel do usuário para o formato esperado por api/enviar-push.js
  const mapaPapeis = {
    aluno: 'alunos',
    bolsista: 'bolsistas',
    prof: 'professores',
    admin: 'coordenacao',
  };
  const papelFormatado = userData?.role ? mapaPapeis[userData.role] || userData.role : 'visitante';

  await setDoc(
    doc(db, 'tokens_notificacao', token),
    {
      token,
      userId: user?.uid || null,
      nome: userData?.nome || 'Visitante',
      papeis: [papelFormatado],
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
