import { useState, useEffect } from 'react';
import { getToken } from 'firebase/messaging';
import { doc, setDoc } from 'firebase/firestore';
import { BellRing, CheckCircle2, Smartphone } from 'lucide-react';
import { db, initMessaging } from './firebase';
import { useAuth } from './AuthContext';

export default function BotaoNotificacoes({ compacto = false }) {
  const { user, userData } = useAuth();
  const [status, setStatus] = useState('padrao'); // 'padrao' | 'ativando' | 'ativado' | 'bloqueado' | 'ios_instalar'
  const [mostrarDicaIos, setMostrarDicaIos] = useState(false);

  useEffect(() => {
    const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone;

    if (isIos && !isStandalone) {
      setStatus('ios_instalar');
      return;
    }

    if ('Notification' in window) {
      if (Notification.permission === 'granted') {
        setStatus('ativado');
      } else if (Notification.permission === 'denied') {
        setStatus('bloqueado');
      }
    }
  }, []);

  const handleAtivar = async () => {
    if (status === 'ios_instalar') {
      setMostrarDicaIos(!mostrarDicaIos);
      return;
    }

    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
      alert('Seu navegador não suporta notificações push.');
      return;
    }

    setStatus('ativando');
    try {
      const permissao = await Notification.requestPermission();
      if (permissao !== 'granted') {
        setStatus('bloqueado');
        alert(
          'As notificações estão bloqueadas no seu navegador. Libere nas configurações do site para receber alertas.'
        );
        return;
      }

      const messaging = await initMessaging();
      if (!messaging) {
        alert('Notificações não suportadas neste dispositivo.');
        setStatus('padrao');
        return;
      }

      const registration = await navigator.serviceWorker.register('/api/sw', {
        scope: '/',
      });

      const token = await getToken(messaging, {
        vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
        serviceWorkerRegistration: registration,
      });

      if (token) {
        const papeis = user
          ? Array.isArray(userData?.roles) && userData.roles.length > 0
            ? userData.roles
            : [userData?.role || 'aluno']
          : ['visitante'];

        await setDoc(
          doc(db, 'tokens_notificacao', token),
          {
            token,
            userId: user?.uid || null,
            nome: userData?.nome || 'Visitante',
            papeis,
            ativo: true,
            atualizadoEm: new Date().toISOString(),
          },
          { merge: true }
        );

        setStatus('ativado');
      }
    } catch (err) {
      console.error('Erro ao ativar notificações:', err);
      alert('Não foi possível ativar as notificações agora.');
      setStatus('padrao');
    }
  };

  if (status === 'ativado') {
    return (
      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
        <CheckCircle2 size={14} className="text-emerald-600" />
        {!compacto && <span>Alertas no Celular Ativos</span>}
      </div>
    );
  }

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={handleAtivar}
        disabled={status === 'ativando'}
        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#4A041C] hover:bg-[#D81B60] text-white text-xs font-bold uppercase shadow-sm transition cursor-pointer"
      >
        {status === 'ios_instalar' ? (
          <Smartphone size={15} />
        ) : (
          <BellRing size={15} />
        )}
        <span>
          {status === 'ativando'
            ? 'Ativando...'
            : status === 'ios_instalar'
            ? 'Ativar no iPhone'
            : compacto
            ? 'Ativar Avisos'
            : 'Receber Notificações no Celular'}
        </span>
      </button>

      {mostrarDicaIos && (
        <div className="mt-2 p-3 rounded-xl bg-white border border-zinc-200 shadow-lg text-xs text-zinc-700 max-w-xs z-50">
          <p className="font-bold text-[#4A041C] mb-1">
            Para ativar no iPhone / iPad:
          </p>
          <ol className="list-decimal pl-4 space-y-1">
            <li>
              Toque no ícone <strong>Compartilhar</strong> (quadrado com seta
              para cima) no Safari.
            </li>
            <li>
              Escolha <strong>Adicionar à Tela de Início</strong>.
            </li>
            <li>
              Abra o app pela tela inicial e toque neste botão novamente.
            </li>
          </ol>
        </div>
      )}
    </div>
  );
}
