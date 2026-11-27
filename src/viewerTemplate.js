const THEME_COLORS = {
  'eda-turquesa': '#0d9488',
  'luisa-pastel': '#8b7ae8',
  'coolest-teal': '#08A4A2',
  'alto-contraste': '#1F263C',
};

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonForScript(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

function renderViewerErrorHtml({ status = 404, title = 'Enlace no encontrado', message = 'Esta aplicación no existe.' }) {
  const icon = status === 403 ? '🔐' : '🔍';
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)} · App Abuelos</title>
  <link rel="icon" type="image/png" href="/icon-192.png" />
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="min-h-screen flex items-center justify-center p-6 bg-[#1F263C] text-white font-sans">
  <div class="max-w-md w-full bg-[#171E31] border-2 border-[#08A4A2]/40 rounded-3xl p-8 text-center shadow-2xl space-y-5">
    <div class="text-6xl">${icon}</div>
    <h1 class="text-2xl font-black uppercase tracking-tight">${escapeHtml(title)}</h1>
    <p class="text-slate-300 font-medium leading-relaxed">${escapeHtml(message)}</p>
    <a href="/#generador" class="inline-flex items-center justify-center gap-2 w-full py-3.5 px-6 rounded-full bg-[#08A4A2] hover:bg-[#3CC4C2] text-[#1F263C] font-black uppercase tracking-wider transition">
      Ir al Generador
    </a>
  </div>
</body>
</html>`;
}

function renderViewerHtml(appObj, { isOwner = false } = {}) {
  const d = appObj.data || {};
  const theme = appObj.theme || 'eda-turquesa';
  const themeColor = THEME_COLORS[theme] || '#08A4A2';
  const title = appObj.title || `App de ${d.nombre || 'Abuelos'}`;
  const shortTitle = title.slice(0, 16);
  const slug = appObj.slug || appObj.private_token;
  const manifestHref = `/${encodeURIComponent(slug)}/manifest.json`;

  const initialPayload = safeJsonForScript({
    app: {
      id: appObj.id,
      slug,
      private_token: appObj.private_token,
      title,
      theme,
      owner_only: Boolean(appObj.owner_only),
      data: d,
    },
    isOwner: Boolean(isOwner),
  });

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="description" content="${escapeHtml(title)} — Llamadas rápidas, emergencias y carnet de obra social." />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="Aplicación accesible para adultos mayores: llamadas en 1 toque, emergencias y carnet de obra social." />
  <meta property="og:type" content="website" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
  <meta name="apple-mobile-web-app-title" content="${escapeHtml(shortTitle)}" />
  <meta name="theme-color" content="${escapeHtml(themeColor)}" id="metaThemeColor" />
  <link rel="icon" type="image/png" href="/icon-192.png" />
  <link rel="apple-touch-icon" href="/icon-192.png" />
  <link rel="manifest" href="${escapeHtml(manifestHref)}" />
  <title>${escapeHtml(title)}</title>

  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800;900&family=Nunito:wght@600;700;800;900&display=swap" rel="stylesheet" />
  <script src="https://cdn.tailwindcss.com"></script>

  <style>
    :root {
      --bg-page: #f1f5f9;
      --header-bg: linear-gradient(135deg, #0f766e 0%, #0d9488 100%);
      --header-text: #ffffff;
      --header-sub: #ccfbf1;
      --card-bg: #ffffff;
      --card-border: #0d9488;
      --pill-bg: #ccfbf1;
      --pill-text: #115e59;
      --text-main: #0f172a;
      --text-muted: #475569;
      --call-icon-bg: #059669;
      --font-main: 'Inter', system-ui, sans-serif;
    }

    body[data-theme="luisa-pastel"] {
      --bg-page: #f0f4ff;
      --header-bg: linear-gradient(135deg, #b8d4f8 0%, #d4b8f8 100%);
      --header-text: #2d3a6a;
      --header-sub: #4a5490;
      --card-bg: #ffffff;
      --card-border: #b8d4f8;
      --pill-bg: #ead6ff;
      --pill-text: #4a4080;
      --text-main: #2d3a6a;
      --text-muted: #64748b;
      --call-icon-bg: #7a60e8;
      --font-main: 'Nunito', 'Inter', sans-serif;
    }

    body[data-theme="coolest-teal"] {
      --bg-page: #F1F2F3;
      --header-bg: linear-gradient(135deg, #1F263C 0%, #124B59 60%, #08A4A2 100%);
      --header-text: #FFFFFF;
      --header-sub: #FFD24A;
      --card-bg: #FFFFFF;
      --card-border: #08A4A2;
      --pill-bg: #08A4A2;
      --pill-text: #1F263C;
      --text-main: #1F263C;
      --text-muted: #464E68;
      --call-icon-bg: #08A4A2;
      --font-main: 'Inter', system-ui, sans-serif;
    }

    body[data-theme="alto-contraste"] {
      --bg-page: #0f172a;
      --header-bg: linear-gradient(135deg, #1F263C 0%, #111728 100%);
      --header-text: #F6BD00;
      --header-sub: #F1F2F3;
      --card-bg: #1e293b;
      --card-border: #F6BD00;
      --pill-bg: #F6BD00;
      --pill-text: #111728;
      --text-main: #FFFFFF;
      --text-muted: #cbd5e1;
      --call-icon-bg: #F6BD00;
      --font-main: 'Inter', system-ui, sans-serif;
    }

    body.dark-mode {
      --bg-page: #111728;
      --card-bg: #1e243a;
      --text-main: #F1F2F3;
      --text-muted: #94a3b8;
    }

    body {
      font-family: var(--font-main);
      background-color: var(--bg-page);
      color: var(--text-main);
      min-height: 100dvh;
      -webkit-tap-highlight-color: transparent;
    }

    .app-header {
      background: var(--header-bg);
      color: var(--header-text);
    }

    .section-pill {
      background: var(--pill-bg);
      color: var(--pill-text);
    }

    .contact-card {
      background: var(--card-bg);
      border: 3px solid var(--card-border);
      color: var(--text-main);
      transition: transform 0.14s ease, box-shadow 0.14s ease;
    }
    .contact-card:active {
      transform: scale(0.97);
    }

    .call-badge {
      background: var(--call-icon-bg);
      color: #ffffff;
    }
    body[data-theme="alto-contraste"] .call-badge {
      color: #111728;
    }

    .pulse-ring {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.55);
      animation: pulsering 2s ease-out infinite;
      pointer-events: none;
    }
    @keyframes pulsering {
      0% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.5); }
      70% { box-shadow: 0 0 0 14px rgba(239, 68, 68, 0); }
      100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
    }
  </style>
</head>
<body data-theme="${escapeHtml(theme)}" class="antialiased">

  <div id="appShell" class="max-w-lg mx-auto min-h-screen flex flex-col shadow-2xl">
    <!-- HEADER -->
    <header class="app-header px-5 pt-6 pb-7 rounded-b-3xl shadow-lg relative">
      <div class="flex items-center justify-between gap-2 mb-4">
        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/15 backdrop-blur-sm text-xs font-extrabold uppercase tracking-wider">
          <span>👴👵</span>
          <span>App Abuelos</span>
        </span>
        <div class="flex items-center gap-2">
          <button id="btnInstall" class="px-3.5 py-2 rounded-full bg-[#F6BD00] hover:bg-[#FFD24A] text-[#1F263C] font-black text-sm shadow-md flex items-center gap-1.5 transition active:scale-95">
            <span>📲</span>
            <span>Instalar</span>
          </button>
          <button id="btnDark" aria-label="Cambiar modo oscuro" class="w-10 h-10 rounded-full bg-black/15 hover:bg-black/25 flex items-center justify-center text-xl transition">
            🌙
          </button>
        </div>
      </div>

      <!-- Optional Clock -->
      <div id="clockBox" class="text-center mb-3">
        <div id="clockTime" class="text-4xl font-black tracking-tight">00:00</div>
        <div id="clockDate" class="text-sm font-bold opacity-85 capitalize"></div>
      </div>

      <!-- Profile -->
      <div class="flex items-center gap-4">
        <div id="grandparentAvatarWrap" class="w-16 h-16 rounded-full overflow-hidden border-2 border-white/70 bg-white/20 flex items-center justify-center text-3xl flex-shrink-0 shadow-md">
          <span id="grandparentAvatarFallback">👴</span>
          <img id="grandparentAvatarImg" src="" alt="Foto" class="hidden w-full h-full object-cover" />
        </div>
        <div class="min-w-0 flex-1">
          <p class="text-xs font-extrabold uppercase tracking-widest opacity-80">Hola,</p>
          <h1 id="viewNombre" class="text-3xl font-black leading-tight truncate">${escapeHtml(d.nombre || title)}</h1>
          <div id="phoneBadge" class="mt-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-black/15 text-base font-extrabold">
            <span>📱</span>
            <span>Mi tel:</span>
            <span id="viewTelefono">${escapeHtml(d.telefono || '')}</span>
          </div>
        </div>
      </div>
    </header>

    <!-- CONTENT -->
    <main class="flex-1 px-4 py-6 space-y-8">
      <section id="secFamilia" class="space-y-4">
        <div class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full section-pill font-black text-lg">
          <span>👨‍👩‍👧‍👦</span>
          <span>Mi Familia</span>
        </div>
        <div id="contactsList" class="space-y-3"></div>
      </section>

      <section id="secSalud" class="space-y-4">
        <div class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full section-pill font-black text-lg">
          <span>🚑</span>
          <span>Salud y Emergencias</span>
        </div>
        <div id="emergencyList" class="space-y-3.5"></div>
      </section>

      <section id="secCarnet" class="space-y-3">
        <div class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full section-pill font-black text-lg">
          <span>🪪</span>
          <span>Mi Carnet de Obra Social</span>
        </div>

        <div class="contact-card rounded-3xl overflow-hidden shadow-xl">
          <div class="app-header px-5 py-3.5 flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              <span class="text-2xl">🪪</span>
              <span class="font-black text-xl">Datos de Salud</span>
            </div>
            <span class="text-xs font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-black/20">Emergencia</span>
          </div>
          <div id="carnetRows" class="p-5 divide-y divide-slate-200/40 space-y-3"></div>
        </div>
      </section>
    </main>

    <!-- FOOTER -->
    <footer class="px-4 py-5 text-center text-xs font-bold opacity-75 space-y-2">
      <p>Creada con el Generador de Apps para Abuelos · Coolest Projects Argentina</p>
      <a id="ownerEditLink" href="/#generador" class="hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#08A4A2]/20 text-[#08A4A2] font-extrabold hover:underline">
        ✏️ Editar esta app desde mi panel
      </a>
    </footer>
  </div>

  <!-- INSTALL MODAL -->
  <div id="installModal" class="hidden fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
    <div class="bg-white text-slate-900 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
      <div class="flex items-center justify-between border-b pb-3">
        <h2 class="text-xl font-black text-[#1F263C]">📲 Instalar en el celular</h2>
        <button id="closeInstallModal" class="text-2xl font-bold text-slate-400 hover:text-slate-700">✕</button>
      </div>
      <p class="text-base font-semibold text-slate-700">
        Guardá esta app como un ícono directo en la pantalla de inicio del celular del abuelo/a:
      </p>
      <div class="bg-teal-50 border-2 border-teal-200 rounded-2xl p-3.5 text-sm space-y-1">
        <p class="font-black text-teal-900">🤖 Android (Chrome):</p>
        <p class="font-semibold text-slate-700">Tocá los 3 puntos (⋮) arriba a la derecha → <strong>"Agregar a la pantalla principal"</strong> o <strong>"Instalar aplicación"</strong>.</p>
      </div>
      <div class="bg-sky-50 border-2 border-sky-200 rounded-2xl p-3.5 text-sm space-y-1">
        <p class="font-black text-sky-900">🍏 iPhone / iPad (Safari):</p>
        <p class="font-semibold text-slate-700">Tocá <strong>Compartir (📤)</strong> abajo → <strong>"Agregar al inicio"</strong>.</p>
      </div>
      <button id="okInstallModal" class="w-full py-3.5 rounded-2xl bg-[#08A4A2] text-[#1F263C] font-black text-lg">
        Entendido 👍
      </button>
    </div>
  </div>

  <script>
    window.__INITIAL_APP__ = ${initialPayload};

    function escapeHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function cleanTel(phone) {
      return String(phone || '').replace(/[^\\d+*#]/g, '');
    }

    function updateClock() {
      const now = new Date();
      document.getElementById('clockTime').textContent = now.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
      document.getElementById('clockDate').textContent = now.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
    }

    document.getElementById('btnDark').addEventListener('click', () => {
      document.body.classList.toggle('dark-mode');
      document.getElementById('btnDark').textContent = document.body.classList.contains('dark-mode') ? '☀️' : '🌙';
    });

    let deferredPrompt = null;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
    });

    const installModal = document.getElementById('installModal');
    document.getElementById('btnInstall').addEventListener('click', async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        deferredPrompt = null;
      } else {
        installModal.classList.remove('hidden');
      }
    });
    document.getElementById('closeInstallModal').addEventListener('click', () => installModal.classList.add('hidden'));
    document.getElementById('okInstallModal').addEventListener('click', () => installModal.classList.add('hidden'));

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    (function renderInitial() {
      const { app: appObj, isOwner } = window.__INITIAL_APP__;
      const d = appObj.data || {};

      if (d.mostrarReloj === false) {
        document.getElementById('clockBox').classList.add('hidden');
      } else {
        updateClock();
        setInterval(updateClock, 15000);
      }

      if (!d.telefono) {
        document.getElementById('phoneBadge').classList.add('hidden');
      }
      if (d.foto) {
        const img = document.getElementById('grandparentAvatarImg');
        img.src = d.foto;
        img.classList.remove('hidden');
        document.getElementById('grandparentAvatarFallback').classList.add('hidden');
      }

      const contacts = Array.isArray(d.contactos) ? d.contactos : [];
      const contactsEl = document.getElementById('contactsList');
      if (contacts.length === 0) {
        document.getElementById('secFamilia').classList.add('hidden');
      } else {
        contacts.forEach((c) => {
          if (!c.nombre && !c.telefono) return;
          const a = document.createElement('a');
          a.href = 'tel:' + cleanTel(c.telefono);
          a.className = 'contact-card flex items-center justify-between gap-3 p-3.5 rounded-2xl shadow-md no-underline';
          a.setAttribute('aria-label', 'Llamar a ' + (c.nombre || 'familiar'));

          const avatarHtml = c.foto
            ? '<img src="' + escapeHtml(c.foto) + '" alt="' + escapeHtml(c.nombre) + '" class="w-16 h-16 rounded-2xl object-cover border-2 border-current/20 flex-shrink-0" />'
            : '<div class="w-16 h-16 rounded-2xl bg-slate-200/60 flex items-center justify-center text-3xl flex-shrink-0">' + escapeHtml(c.emoji || '👤') + '</div>';

          a.innerHTML =
            '<div class="flex items-center gap-3.5 min-w-0 flex-1">' +
              avatarHtml +
              '<div class="min-w-0">' +
                '<span class="block text-xs font-extrabold uppercase tracking-wider opacity-70">' + escapeHtml(c.parentesco || 'Familiar') + '</span>' +
                '<span class="block text-2xl font-black leading-tight truncate">' + escapeHtml(c.nombre || 'Sin nombre') + '</span>' +
                '<span class="block text-sm font-bold opacity-75">' + escapeHtml(c.telefono || '') + '</span>' +
              '</div>' +
            '</div>' +
            '<span class="call-badge w-14 h-14 rounded-full flex items-center justify-center text-2xl shadow-lg flex-shrink-0">📞</span>';
          contactsEl.appendChild(a);
        });
      }

      const emerList = document.getElementById('emergencyList');
      const emerItems = [];
      if (d.emergencia && (d.emergencia.telefono || d.emergencia.nombre)) {
        emerItems.push({
          title: 'EMERGENCIAS',
          sub: (d.emergencia.nombre || 'Ambulancia') + ' · ' + (d.emergencia.telefono || '107'),
          tel: d.emergencia.telefono || '107',
          icon: '🚑',
          classes: 'bg-gradient-to-r from-red-600 to-red-700 border-4 border-red-400',
          pulse: true,
        });
      }
      if (d.clinica && (d.clinica.telefono || d.clinica.nombre)) {
        emerItems.push({
          title: d.clinica.nombre || 'Clínica / Hospital',
          sub: 'Clínica · ' + (d.clinica.telefono || ''),
          tel: d.clinica.telefono || '',
          icon: '🏥',
          classes: 'bg-gradient-to-r from-sky-700 to-sky-800 border-2 border-sky-400',
        });
      }
      if (d.medico && (d.medico.telefono || d.medico.nombre)) {
        emerItems.push({
          title: d.medico.nombre || 'Médico/a de cabecera',
          sub: 'Médico/a · ' + (d.medico.telefono || ''),
          tel: d.medico.telefono || '',
          icon: '🩺',
          classes: 'bg-gradient-to-r from-emerald-700 to-emerald-800 border-2 border-emerald-400',
        });
      }

      if (emerItems.length === 0) {
        document.getElementById('secSalud').classList.add('hidden');
      } else {
        emerItems.forEach((item) => {
          const a = document.createElement('a');
          a.href = 'tel:' + cleanTel(item.tel);
          a.className = 'relative flex items-center justify-between gap-3 p-4 rounded-2xl text-white shadow-xl transition active:scale-95 no-underline ' + item.classes;
          a.innerHTML =
            (item.pulse ? '<span class="pulse-ring"></span>' : '') +
            '<div class="flex items-center gap-3.5 min-w-0">' +
              '<span class="text-4xl bg-white/20 p-2.5 rounded-2xl flex-shrink-0">' + item.icon + '</span>' +
              '<div class="min-w-0">' +
                '<span class="block text-2xl font-black leading-tight truncate">' + escapeHtml(item.title) + '</span>' +
                '<span class="block text-sm font-bold opacity-90 truncate">' + escapeHtml(item.sub) + '</span>' +
              '</div>' +
            '</div>' +
            '<span class="text-3xl bg-white/20 p-3 rounded-full flex-shrink-0">📞</span>';
          emerList.appendChild(a);
        });
      }

      const c = d.carnet || {};
      const rows = [
        { icon: '🏛️', label: 'Obra Social / Prepaga', val: c.obraSocial },
        { icon: '🔢', label: 'N° de Carnet / Afiliado', val: c.numeroCarnet },
        { icon: '🪪', label: 'DNI', val: c.dni },
        { icon: '🩸', label: 'Tipo de Sangre', val: c.sangre, accent: 'text-red-600' },
        { icon: '⚠️', label: 'Alergias', val: c.alergias, accent: 'text-amber-600' },
        { icon: '💊', label: 'Medicamentos que toma', val: c.medicamentos },
        { icon: '📋', label: 'Información Médica', val: c.infoMedica },
      ].filter((r) => r.val && String(r.val).trim());

      const carnetEl = document.getElementById('carnetRows');
      if (rows.length === 0) {
        document.getElementById('secCarnet').classList.add('hidden');
      } else {
        rows.forEach((r, idx) => {
          const div = document.createElement('div');
          div.className = 'flex items-start gap-3 ' + (idx > 0 ? 'pt-3' : '');
          div.innerHTML =
            '<span class="text-2xl flex-shrink-0 mt-0.5">' + r.icon + '</span>' +
            '<div class="min-w-0 flex-1">' +
              '<span class="block text-xs font-extrabold uppercase tracking-wider opacity-65">' + r.label + '</span>' +
              '<p class="text-xl font-black leading-snug whitespace-pre-line ' + (r.accent || '') + '">' + escapeHtml(r.val) + '</p>' +
            '</div>';
          carnetEl.appendChild(div);
        });
      }

      if (isOwner) {
        document.getElementById('ownerEditLink').classList.remove('hidden');
      }
    })();
  </script>
</body>
</html>`;
}

module.exports = {
  THEME_COLORS,
  renderViewerHtml,
  renderViewerErrorHtml,
};
