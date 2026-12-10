importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "COLE_AQUI_O_VALOR_DE_VITE_FIREBASE_API_KEY",
  authDomain: "COLE_AQUI_O_VALOR_DE_VITE_FIREBASE_AUTH_DOMAIN",
  projectId: "COLE_AQUI_O_VALOR_DE_VITE_FIREBASE_PROJECT_ID",
  storageBucket: "COLE_AQUI_O_VALOR_DE_VITE_FIREBASE_STORAGE_BUCKET",
  messagingSenderId: "COLE_AQUI_O_VALOR_DE_VITE_FIREBASE_MESSAGING_SENDER_ID",
  appId: "COLE_AQUI_O_VALOR_DE_VITE_FIREBASE_APP_ID"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const titulo = payload.notification?.title || "No Compasso Studio de Dança";
  const opcoes = {
    body: payload.notification?.body || "Você tem uma nova atualização.",
    icon: "/logo-studio.png",
    badge: "/logo-studio.png",
    data: {
      url: payload.data?.url || "/"
    }
  };

  self.registration.showNotification(titulo, opcoes);
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const urlDestino = event.notification.data?.url || '/';
  event.waitUntil(clients.openWindow(urlDestino));
});
