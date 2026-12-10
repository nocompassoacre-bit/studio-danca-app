// firebase-messaging-sw.js
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "SUA_API_KEY",
  authDomain: "SEU_PROJETO.firebaseapp.com",
  projectId: "SEU_PROJECT_ID",
  storageBucket: "SEU_PROJETO.appspot.com",
  messagingSenderId: "SEU_SENDER_ID",
  appId: "SEU_APP_ID"
});

const messaging = firebase.messaging();

// Recebe notificações em segundo plano (site fechado ou minimizado)
messaging.onBackgroundMessage((payload) => {
  const titulo = payload.notification?.title || "Novo aviso";
  const opcoes = {
    body: payload.notification?.body || "",
    icon: "/icon-192x192.png", // Ícone do seu site/studio
    badge: "/badge-72x72.png", // Ícone monocromático pequeno para a barra do Android
    data: {
      url: payload.data?.url || "/" // Link para abrir ao clicar na notificação
    }
  };

  self.registration.showNotification(titulo, opcoes);
});

// Abre o link específico quando o usuário toca na notificação
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const urlDestino = event.notification.data?.url || '/';
  event.waitUntil(clients.openWindow(urlDestino));
});
