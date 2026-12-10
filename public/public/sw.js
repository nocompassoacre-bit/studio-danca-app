/* eslint-disable no-undef */
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'COLE_SUA_VITE_FIREBASE_API_KEY_AQUI',
  authDomain: 'COLE_SEU_VITE_FIREBASE_AUTH_DOMAIN_AQUI',
  projectId: 'COLE_SEU_VITE_FIREBASE_PROJECT_ID_AQUI',
  storageBucket: 'COLE_SEU_VITE_FIREBASE_STORAGE_BUCKET_AQUI',
  messagingSenderId: 'COLE_SEU_VITE_FIREBASE_MESSAGING_SENDER_ID_AQUI',
  appId: 'COLE_SEU_VITE_FIREBASE_APP_ID_AQUI',
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const titulo = payload.notification?.title || 'No Compasso Studio';
  const opcoes = {
    body: payload.notification?.body || '',
    icon: '/logo-studio.png',
    badge: '/logo-studio.png',
    data: { url: payload.data?.url || '/' },
  };
  self.registration.showNotification(titulo, opcoes);
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const urlDestino = event.notification.data?.url || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((lista) => {
      for (const client of lista) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.navigate(urlDestino);
          return client.focus();
        }
      }
      if (clients.openWindow) return clients.openWindow(urlDestino);
    })
  );
});
