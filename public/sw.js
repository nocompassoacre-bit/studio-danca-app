importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

const params = new URL(self.location.href).searchParams;

const firebaseConfig = {
  apiKey: params.get('apiKey') || '',
  authDomain: params.get('authDomain') || '',
  projectId: params.get('projectId') || '',
  storageBucket: params.get('storageBucket') || '',
  messagingSenderId: params.get('messagingSenderId') || '',
  appId: params.get('appId') || '',
};

if (firebaseConfig.apiKey && !firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

if (firebase.apps.length) {
  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    const titulo = payload.notification?.title || 'No Compasso Studio de Dança';
    const opcoes = {
      body: payload.notification?.body || 'Você recebeu uma nova mensagem ou aviso.',
      icon: '/logo-studio.png',
      badge: '/logo-studio.png',
      data: payload.data || {},
    };
    self.registration.showNotification(titulo, opcoes);
  });
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const urlDestino = event.notification.data?.url || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow(urlDestino);
    })
  );
});

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});
