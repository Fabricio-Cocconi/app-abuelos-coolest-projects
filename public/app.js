// ─── STATE ────────────────────────────────────────────────────────────────────
let currentUser = null;
let myApps = [];
let mainPhotoDataUrl = '';
let slugEditedManually = false;
let firebaseAuthInstance = null;
let firebaseSignOutFn = null;
let samplePresetIndex = 0;

const SAMPLE_PRESETS = [
  {
    nombre: 'Abuela Marta',
    telefono: '351 482-9100',
    theme: 'eda-turquesa',
    mostrarReloj: true,
    contactos: [
      { nombre: 'Sofía', parentesco: 'Hija', telefono: '351 612-3456', emoji: '👩', foto: '' },
      { nombre: 'Martín', parentesco: 'Hijo', telefono: '351 698-7654', emoji: '👨', foto: '' },
      { nombre: 'Elena', parentesco: 'Hermana', telefono: '351 544-2211', emoji: '👵', foto: '' },
    ],
    emergencia: { nombre: 'Emergencias 107', telefono: '107' },
    clinica: { nombre: 'Hospital Privado', telefono: '351 468-8200' },
    medico: { nombre: 'Dra. Valeria Gómez', telefono: '351 511-9090' },
    carnet: {
      obraSocial: 'PAMI',
      numeroCarnet: '15-08492013-00/1',
      dni: '14.582.910',
      sangre: 'O Positivo (O+)',
      alergias: 'Ninguna conocida',
      medicamentos: 'Losartán 50mg (mañana) · Aspirina 100mg (almuerzo)',
      infoMedica: 'Hipertensión controlada',
    },
  },
  {
    nombre: 'Abuelo Jorge',
    telefono: '351 421-3344',
    theme: 'luisa-pastel',
    mostrarReloj: true,
    contactos: [
      { nombre: 'Lucía', parentesco: 'Hija', telefono: '351 511-2233', emoji: '👩', foto: '' },
      { nombre: 'Diego', parentesco: 'Hijo', telefono: '351 599-8877', emoji: '👨', foto: '' },
    ],
    emergencia: { nombre: 'Vital Emergencias', telefono: '0810-888-4217' },
    clinica: { nombre: 'Instituto Modelo de Cardiología', telefono: '351 468-9000' },
    medico: { nombre: 'Dr. Roberto Paz', telefono: '351 533-4455' },
    carnet: {
      obraSocial: 'APROSS',
      numeroCarnet: '04-2291834-01',
      dni: '11.390.421',
      sangre: 'A Positivo (A+)',
      alergias: 'Penicilina',
      medicamentos: 'Metformina 850mg (almuerzo y cena)',
      infoMedica: 'Diabetes tipo 2',
    },
  },
];

let contactsState = SAMPLE_PRESETS[0].contactos.map((c) => ({ ...c }));

// ─── HELPERS ──────────────────────────────────────────────────────────────────
function toSlug(raw, autoPrefix = true) {
  let clean = String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
  if (!clean) return '';
  if (autoPrefix && !clean.startsWith('app-')) {
    clean = `app-${clean}`;
  }
  return clean;
}

function getAppPublicUrl(appObj) {
  const pathKey = appObj.slug || `app/${appObj.private_token}`;
  return `${window.location.origin}/${pathKey}`;
}
function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function compressImageFile(file, maxDim = 260) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function api(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Ocurrió un error inesperado.');
  }
  return data;
}

// ─── THEME TOGGLE (COOLEST PROJECTS LIGHT / DARK) ─────────────────────────────
const themeToggle = document.getElementById('themeToggle');
if (localStorage.getItem('cp_theme') === 'dark') {
  document.documentElement.classList.add('dark');
  themeToggle.textContent = '☀️';
}
themeToggle.addEventListener('click', () => {
  const isDark = document.documentElement.classList.toggle('dark');
  localStorage.setItem('cp_theme', isDark ? 'dark' : 'light');
  themeToggle.textContent = isDark ? '☀️' : '🌙';
});

// ─── LIGHTBOX FOR STUDENT SCREENSHOTS ─────────────────────────────────────────
const lightboxModal = document.getElementById('lightboxModal');
document.querySelectorAll('.screenshot-zoom').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.getElementById('lightboxImg').src = btn.dataset.src;
    document.getElementById('lightboxCaption').textContent = btn.dataset.caption || '';
    lightboxModal.classList.remove('hidden');
  });
});
document.getElementById('closeLightbox').addEventListener('click', () => lightboxModal.classList.add('hidden'));
lightboxModal.addEventListener('click', (e) => {
  if (e.target === lightboxModal) lightboxModal.classList.add('hidden');
});

// ─── QR MODAL ─────────────────────────────────────────────────────────────────
const qrModal = document.getElementById('qrModal');
function openQrModal(appObj) {
  const fullUrl = getAppPublicUrl(appObj);
  document.getElementById('qrModalTitle').textContent = `📱 ${appObj.title}`;
  document.getElementById('qrModalUrl').value = fullUrl;
  document.getElementById('qrOpenBtn').href = fullUrl;
  document.getElementById('qrModalImg').src = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(fullUrl)}`;
  qrModal.classList.remove('hidden');
}
document.getElementById('closeQrModal').addEventListener('click', () => qrModal.classList.add('hidden'));
qrModal.addEventListener('click', (e) => {
  if (e.target === qrModal) qrModal.classList.add('hidden');
});
document.getElementById('qrCopyBtn').addEventListener('click', async () => {
  const url = document.getElementById('qrModalUrl').value;
  await navigator.clipboard.writeText(url).catch(() => {});
  const btn = document.getElementById('qrCopyBtn');
  btn.textContent = '¡Copiado!';
  setTimeout(() => (btn.textContent = 'Copiar'), 1800);
});

// ─── AUTH TABS & FORMS ────────────────────────────────────────────────────────
const tabLogin = document.getElementById('tabLogin');
const tabRegister = document.getElementById('tabRegister');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const authError = document.getElementById('authError');

function showAuthError(msg) {
  authError.textContent = msg;
  authError.classList.remove('hidden');
}
function clearAuthError() {
  authError.classList.add('hidden');
}

tabLogin.addEventListener('click', () => {
  clearAuthError();
  loginForm.classList.remove('hidden');
  registerForm.classList.add('hidden');
  tabLogin.className = 'flex-1 py-2.5 rounded-xl font-black text-sm uppercase tracking-wider bg-cp-teal text-cp-navy shadow transition';
  tabRegister.className = 'flex-1 py-2.5 rounded-xl font-black text-sm uppercase tracking-wider text-cp-muted dark:text-slate-300 transition';
});

tabRegister.addEventListener('click', () => {
  clearAuthError();
  registerForm.classList.remove('hidden');
  loginForm.classList.add('hidden');
  tabRegister.className = 'flex-1 py-2.5 rounded-xl font-black text-sm uppercase tracking-wider bg-cp-gold text-cp-navy shadow transition';
  tabLogin.className = 'flex-1 py-2.5 rounded-xl font-black text-sm uppercase tracking-wider text-cp-muted dark:text-slate-300 transition';
});

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearAuthError();
  try {
    const res = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: document.getElementById('loginEmail').value,
        password: document.getElementById('loginPassword').value,
      }),
    });
    currentUser = res.user;
    await enterDashboard();
  } catch (err) {
    showAuthError(err.message);
  }
});

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearAuthError();
  try {
    const res = await api('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: document.getElementById('regName').value,
        email: document.getElementById('regEmail').value,
        password: document.getElementById('regPassword').value,
      }),
    });
    currentUser = res.user;
    await enterDashboard();
  } catch (err) {
    showAuthError(err.message);
  }
});

document.getElementById('btnLogout').addEventListener('click', async () => {
  await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
  if (firebaseAuthInstance && firebaseSignOutFn) {
    await firebaseSignOutFn(firebaseAuthInstance).catch(() => {});
  }
  currentUser = null;
  myApps = [];
  renderAuthView();
});

// ─── DASHBOARD & MY PRIVATE APPS ──────────────────────────────────────────────
function renderAuthView() {
  document.getElementById('authSection').classList.remove('hidden');
  document.getElementById('dashboardSection').classList.add('hidden');
  document.getElementById('navAuthBtn').textContent = 'Ingresar / Crear App';
}

async function enterDashboard() {
  document.getElementById('authSection').classList.add('hidden');
  document.getElementById('dashboardSection').classList.remove('hidden');
  document.getElementById('userGreeting').textContent = `Hola, ${currentUser.name}`;
  document.getElementById('userEmailDisplay').textContent = currentUser.email;
  document.getElementById('navAuthBtn').textContent = `Mis Apps (${currentUser.name.split(' ')[0]})`;
  const prefixEl = document.getElementById('slugDomainPrefix');
  if (prefixEl) prefixEl.textContent = `${window.location.host}/`;
  await loadMyApps();
  if (!document.getElementById('editAppId').value) {
    applyPreset(0);
  } else {
    renderContactsForm();
    renderLivePreview();
  }
}

async function loadMyApps() {
  const res = await api('/api/apps');
  myApps = res.apps || [];
  renderMyAppsGrid();
}

const THEME_LABELS = {
  'eda-turquesa': 'Turquesa Accesible',
  'luisa-pastel': 'Pastel Suave',
  'coolest-teal': 'Coolest Projects',
  'alto-contraste': 'Alto Contraste',
};

function renderMyAppsGrid() {
  const grid = document.getElementById('myAppsGrid');
  document.getElementById('appsCountBadge').textContent = String(myApps.length);
  grid.innerHTML = '';

  if (myApps.length === 0) {
    grid.innerHTML = `
      <div class="md:col-span-2 lg:col-span-3 bg-white dark:bg-cp-navyDark rounded-3xl border-2 border-dashed border-slate-300 dark:border-slate-600 p-8 text-center space-y-2">
        <p class="text-3xl">📱</p>
        <p class="text-lg font-black text-cp-navy dark:text-white">Todavía no creaste ninguna app</p>
        <p class="text-sm text-cp-muted dark:text-slate-300">Completá el formulario de abajo y hacé clic en <strong>"Crear App y Generar Enlace Privado"</strong>.</p>
      </div>
    `;
    return;
  }

  myApps.forEach((appObj) => {
    const fullUrl = getAppPublicUrl(appObj);
    const card = document.createElement('div');
    card.className = 'bg-white dark:bg-cp-navyDark rounded-3xl border-2 border-slate-200 dark:border-slate-700 p-5 shadow-lg flex flex-col gap-4';
    card.innerHTML = `
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <span class="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider ${appObj.owner_only ? 'bg-amber-100 text-amber-800' : 'bg-cp-teal/15 text-cp-tealDark dark:text-cp-tealLight'}">
            ${appObj.owner_only ? '🔐 Solo mi cuenta' : '🌐 Enlace público'}
          </span>
          <h4 class="text-xl font-black text-cp-navy dark:text-white truncate mt-1">${esc(appObj.title)}</h4>
          <p class="text-xs font-mono font-bold text-cp-tealDark dark:text-cp-tealLight truncate">/${esc(appObj.slug || '')}</p>
          <p class="text-xs font-bold text-cp-muted dark:text-slate-400">
            Estilo: ${esc(THEME_LABELS[appObj.theme] || appObj.theme)} · ${(appObj.data?.contactos || []).length} contactos
          </p>
        </div>
        <span class="text-3xl flex-shrink-0">👵</span>
      </div>

      <div class="grid grid-cols-2 gap-2">
        <a href="${esc(fullUrl)}" target="_blank" class="py-2.5 px-3 rounded-xl bg-cp-teal hover:bg-cp-tealLight text-cp-navy font-black text-xs text-center uppercase tracking-wider transition">
          Abrir App ↗
        </a>
        <button type="button" data-action="qr" class="py-2.5 px-3 rounded-xl bg-cp-gold hover:bg-cp-goldLight text-cp-navy font-black text-xs uppercase tracking-wider transition">
          Enlace / QR 📱
        </button>
      </div>

      <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-700 text-xs font-extrabold">
        <button type="button" data-action="edit" class="text-cp-tealDark dark:text-cp-tealLight hover:underline">✏️ Editar</button>
        <button type="button" data-action="regen" class="text-amber-600 dark:text-amber-400 hover:underline">🔄 Nuevo link</button>
        <button type="button" data-action="delete" class="text-red-600 dark:text-red-400 hover:underline">🗑️ Borrar</button>
      </div>
    `;

    card.querySelector('[data-action="qr"]').addEventListener('click', () => openQrModal(appObj));
    card.querySelector('[data-action="edit"]').addEventListener('click', () => loadAppIntoBuilder(appObj));
    card.querySelector('[data-action="regen"]').addEventListener('click', async () => {
      if (!confirm('¿Generar un nuevo enlace privado? El enlace anterior dejará de funcionar inmediatamente.')) return;
      await api(`/api/apps/${appObj.id}/regenerate-token`, { method: 'POST' });
      await loadMyApps();
    });
    card.querySelector('[data-action="delete"]').addEventListener('click', async () => {
      if (!confirm(`¿Seguro que querés eliminar "${appObj.title}"?`)) return;
      await api(`/api/apps/${appObj.id}`, { method: 'DELETE' });
      await loadMyApps();
    });

    grid.appendChild(card);
  });
}

// ─── BUILDER FORM & CONTACTS ──────────────────────────────────────────────────
function renderContactsForm() {
  const container = document.getElementById('contactsFormList');
  container.innerHTML = '';

  contactsState.forEach((c, idx) => {
    const row = document.createElement('div');
    row.className = 'p-3.5 rounded-2xl bg-slate-50 dark:bg-cp-navy border border-slate-200 dark:border-slate-700 space-y-2.5';
    row.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2.5">
          <div class="w-11 h-11 rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-xl flex-shrink-0">
            ${c.foto ? `<img src="${esc(c.foto)}" class="w-full h-full object-cover" />` : esc(c.emoji || '👤')}
          </div>
          <span class="text-xs font-black uppercase tracking-wider text-cp-muted dark:text-slate-300">Familiar ${idx + 1}</span>
        </div>
        <div class="flex items-center gap-2">
          <label class="px-2.5 py-1 rounded-lg bg-cp-teal/15 text-cp-tealDark dark:text-cp-tealLight text-xs font-extrabold cursor-pointer">
            📷 Foto
            <input type="file" accept="image/*" class="hidden contact-photo-input" data-idx="${idx}" />
          </label>
          <button type="button" class="px-2 py-1 rounded-lg bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-300 text-xs font-bold remove-contact" data-idx="${idx}">✕</button>
        </div>
      </div>
      <div class="grid sm:grid-cols-3 gap-2">
        <input type="text" class="cp-input text-sm py-2 c-nombre" data-idx="${idx}" value="${esc(c.nombre)}" placeholder="Nombre (ej: Gustavo)" />
        <input type="text" class="cp-input text-sm py-2 c-parentesco" data-idx="${idx}" value="${esc(c.parentesco)}" placeholder="Hijo/a, Hermano/a" />
        <input type="tel" class="cp-input text-sm py-2 c-tel" data-idx="${idx}" value="${esc(c.telefono)}" placeholder="Teléfono" />
      </div>
    `;
    container.appendChild(row);
  });

  container.querySelectorAll('.c-nombre').forEach((el) =>
    el.addEventListener('input', (e) => {
      contactsState[Number(e.target.dataset.idx)].nombre = e.target.value;
      renderLivePreview();
    })
  );
  container.querySelectorAll('.c-parentesco').forEach((el) =>
    el.addEventListener('input', (e) => {
      contactsState[Number(e.target.dataset.idx)].parentesco = e.target.value;
      renderLivePreview();
    })
  );
  container.querySelectorAll('.c-tel').forEach((el) =>
    el.addEventListener('input', (e) => {
      contactsState[Number(e.target.dataset.idx)].telefono = e.target.value;
      renderLivePreview();
    })
  );
  container.querySelectorAll('.contact-photo-input').forEach((el) =>
    el.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const idx = Number(e.target.dataset.idx);
      contactsState[idx].foto = await compressImageFile(file);
      renderContactsForm();
      renderLivePreview();
    })
  );
  container.querySelectorAll('.remove-contact').forEach((el) =>
    el.addEventListener('click', (e) => {
      const idx = Number(e.target.dataset.idx);
      contactsState.splice(idx, 1);
      renderContactsForm();
      renderLivePreview();
    })
  );
}

document.getElementById('btnAddContact').addEventListener('click', () => {
  contactsState.push({ nombre: '', parentesco: 'Familiar', telefono: '', emoji: '👤', foto: '' });
  renderContactsForm();
  renderLivePreview();
});

document.getElementById('fFotoFile').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  mainPhotoDataUrl = await compressImageFile(file);
  document.getElementById('clearMainPhoto').classList.remove('hidden');
  renderLivePreview();
});

document.getElementById('clearMainPhoto').addEventListener('click', () => {
  mainPhotoDataUrl = '';
  document.getElementById('fFotoFile').value = '';
  document.getElementById('clearMainPhoto').classList.add('hidden');
  renderLivePreview();
});

function collectFormData() {
  const nombre = document.getElementById('fNombre').value.trim();
  const rawSlug = document.getElementById('fSlug').value.trim();
  const slug = rawSlug ? toSlug(rawSlug, false) : toSlug(nombre, true);
  return {
    title: nombre ? `App de ${nombre}` : 'Mi App para Abuelos',
    slug,
    theme: document.getElementById('fTheme').value,
    owner_only: document.getElementById('fOwnerOnly').checked,
    data: {
      nombre: nombre || 'Abuelo/a',
      telefono: document.getElementById('fTelefono').value.trim(),
      foto: mainPhotoDataUrl,
      mostrarReloj: document.getElementById('fMostrarReloj').checked,
      contactos: contactsState.map((c) => ({ ...c })),
      emergencia: {
        nombre: document.getElementById('fEmerNombre').value.trim(),
        telefono: document.getElementById('fEmerTel').value.trim(),
      },
      clinica: {
        nombre: document.getElementById('fClinicaNombre').value.trim(),
        telefono: document.getElementById('fClinicaTel').value.trim(),
      },
      medico: {
        nombre: document.getElementById('fMedicoNombre').value.trim(),
        telefono: document.getElementById('fMedicoTel').value.trim(),
      },
      carnet: {
        obraSocial: document.getElementById('fObraSocial').value.trim(),
        numeroCarnet: document.getElementById('fNumeroCarnet').value.trim(),
        dni: document.getElementById('fDni').value.trim(),
        sangre: document.getElementById('fSangre').value,
        alergias: document.getElementById('fAlergias').value.trim(),
        medicamentos: document.getElementById('fMedicamentos').value.trim(),
        infoMedica: document.getElementById('fInfoMedica').value.trim(),
      },
    },
  };
}

function applyPreset(idx) {
  const preset = SAMPLE_PRESETS[idx % SAMPLE_PRESETS.length];
  document.getElementById('fNombre').value = preset.nombre;
  document.getElementById('fTelefono').value = preset.telefono;
  slugEditedManually = false;
  document.getElementById('fSlug').value = toSlug(preset.nombre, true);
  document.getElementById('fTheme').value = preset.theme;
  document.getElementById('fMostrarReloj').checked = preset.mostrarReloj !== false;
  document.getElementById('fOwnerOnly').checked = false;
  mainPhotoDataUrl = '';
  document.getElementById('clearMainPhoto').classList.add('hidden');

  contactsState = preset.contactos.map((c) => ({ ...c }));
  document.getElementById('fEmerNombre').value = preset.emergencia.nombre;
  document.getElementById('fEmerTel').value = preset.emergencia.telefono;
  document.getElementById('fClinicaNombre').value = preset.clinica.nombre;
  document.getElementById('fClinicaTel').value = preset.clinica.telefono;
  document.getElementById('fMedicoNombre').value = preset.medico.nombre;
  document.getElementById('fMedicoTel').value = preset.medico.telefono;

  document.getElementById('fObraSocial').value = preset.carnet.obraSocial;
  document.getElementById('fNumeroCarnet').value = preset.carnet.numeroCarnet;
  document.getElementById('fDni').value = preset.carnet.dni;
  document.getElementById('fSangre').value = preset.carnet.sangre;
  document.getElementById('fAlergias').value = preset.carnet.alergias;
  document.getElementById('fMedicamentos').value = preset.carnet.medicamentos;
  document.getElementById('fInfoMedica').value = preset.carnet.infoMedica;

  renderContactsForm();
  renderLivePreview();
}

function clearBuilderFields() {
  document.getElementById('appBuilderForm').reset();
  slugEditedManually = false;
  document.getElementById('fSlug').value = '';
  document.getElementById('fEmerNombre').value = 'Ambulancia / Emergencias';
  document.getElementById('fEmerTel').value = '107';
  document.getElementById('fMostrarReloj').checked = true;
  mainPhotoDataUrl = '';
  document.getElementById('clearMainPhoto').classList.add('hidden');
  contactsState = [
    { nombre: '', parentesco: 'Hija', telefono: '', emoji: '👩', foto: '' },
  ];
  renderContactsForm();
  renderLivePreview();
}

function resetBuilder() {
  document.getElementById('editAppId').value = '';
  document.getElementById('builderModeBadge').textContent = 'Nueva Aplicación';
  document.getElementById('builderHeading').textContent = 'Personalizá tu App para Abuelos';
  document.getElementById('btnSaveApp').textContent = '✨ Crear App y Generar Enlace';
  document.getElementById('btnCancelEdit').classList.add('hidden');
  applyPreset(0);
}

function loadAppIntoBuilder(appObj) {
  const d = appObj.data || {};
  document.getElementById('editAppId').value = String(appObj.id);
  document.getElementById('builderModeBadge').textContent = 'Editando App';
  document.getElementById('builderHeading').textContent = `Editar: ${appObj.title}`;
  document.getElementById('btnSaveApp').textContent = '💾 Guardar Cambios';
  document.getElementById('btnCancelEdit').classList.remove('hidden');

  document.getElementById('fNombre').value = d.nombre || '';
  document.getElementById('fTelefono').value = d.telefono || '';
  document.getElementById('fSlug').value = appObj.slug || '';
  slugEditedManually = true;
  document.getElementById('fTheme').value = appObj.theme || 'eda-turquesa';
  document.getElementById('fMostrarReloj').checked = d.mostrarReloj !== false;
  document.getElementById('fOwnerOnly').checked = Boolean(appObj.owner_only);
  mainPhotoDataUrl = d.foto || '';
  document.getElementById('clearMainPhoto').classList.toggle('hidden', !mainPhotoDataUrl);

  contactsState = Array.isArray(d.contactos) ? d.contactos.map((c) => ({ ...c })) : [];
  document.getElementById('fEmerNombre').value = d.emergencia?.nombre || '';
  document.getElementById('fEmerTel').value = d.emergencia?.telefono || '';
  document.getElementById('fClinicaNombre').value = d.clinica?.nombre || '';
  document.getElementById('fClinicaTel').value = d.clinica?.telefono || '';
  document.getElementById('fMedicoNombre').value = d.medico?.nombre || '';
  document.getElementById('fMedicoTel').value = d.medico?.telefono || '';

  const c = d.carnet || {};
  document.getElementById('fObraSocial').value = c.obraSocial || '';
  document.getElementById('fNumeroCarnet').value = c.numeroCarnet || '';
  document.getElementById('fDni').value = c.dni || '';
  document.getElementById('fSangre').value = c.sangre || '';
  document.getElementById('fAlergias').value = c.alergias || '';
  document.getElementById('fMedicamentos').value = c.medicamentos || '';
  document.getElementById('fInfoMedica').value = c.infoMedica || '';

  renderContactsForm();
  renderLivePreview();
  document.getElementById('builderBox').scrollIntoView({ behavior: 'smooth' });
}

document.getElementById('btnNewApp').addEventListener('click', () => {
  resetBuilder();
  document.getElementById('builderBox').scrollIntoView({ behavior: 'smooth' });
});
document.getElementById('btnCancelEdit').addEventListener('click', resetBuilder);
document.getElementById('btnLoadSample').addEventListener('click', () => {
  samplePresetIndex = (samplePresetIndex + 1) % SAMPLE_PRESETS.length;
  applyPreset(samplePresetIndex);
});
document.getElementById('btnClearForm').addEventListener('click', clearBuilderFields);

// Auto-slug from grandparent name unless manually edited
document.getElementById('fNombre').addEventListener('input', (e) => {
  if (!slugEditedManually) {
    document.getElementById('fSlug').value = toSlug(e.target.value, true);
  }
});
document.getElementById('fSlug').addEventListener('input', (e) => {
  slugEditedManually = e.target.value.trim().length > 0;
});

// Live preview updates on any input change
document.getElementById('appBuilderForm').addEventListener('input', renderLivePreview);
document.getElementById('appBuilderForm').addEventListener('change', renderLivePreview);

function renderLivePreview() {
  const payload = collectFormData();
  const d = payload.data;
  const preview = document.getElementById('livePreview');

  const palettes = {
    'eda-turquesa': { bg: '#f1f5f9', hdr: 'linear-gradient(135deg,#0f766e,#0d9488)', hdrTxt: '#fff', card: '#fff', border: '#0d9488', txt: '#0f172a', call: '#059669' },
    'luisa-pastel': { bg: '#f0f4ff', hdr: 'linear-gradient(135deg,#b8d4f8,#d4b8f8)', hdrTxt: '#2d3a6a', card: '#fff', border: '#b8d4f8', txt: '#2d3a6a', call: '#7a60e8' },
    'coolest-teal': { bg: '#F1F2F3', hdr: 'linear-gradient(135deg,#1F263C,#08A4A2)', hdrTxt: '#fff', card: '#fff', border: '#08A4A2', txt: '#1F263C', call: '#08A4A2' },
    'alto-contraste': { bg: '#0f172a', hdr: 'linear-gradient(135deg,#1F263C,#111728)', hdrTxt: '#F6BD00', card: '#1e293b', border: '#F6BD00', txt: '#fff', call: '#F6BD00' },
  };
  const p = palettes[payload.theme] || palettes['eda-turquesa'];
  const nowStr = new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });

  const contactsHtml = (d.contactos || [])
    .filter((c) => c.nombre || c.telefono)
    .map(
      (c) => `
      <div style="background:${p.card};border:2px solid ${p.border};color:${p.txt}" class="p-2.5 rounded-2xl flex items-center justify-between gap-2 shadow-sm">
        <div class="flex items-center gap-2.5 min-w-0">
          ${c.foto ? `<img src="${esc(c.foto)}" class="w-10 h-10 rounded-xl object-cover flex-shrink-0" />` : `<div class="w-10 h-10 rounded-xl bg-slate-200/70 flex items-center justify-center text-lg flex-shrink-0">${esc(c.emoji || '👤')}</div>`}
          <div class="min-w-0">
            <div class="text-[10px] font-extrabold uppercase opacity-65">${esc(c.parentesco || 'Familiar')}</div>
            <div class="text-sm font-black truncate">${esc(c.nombre || 'Familiar')}</div>
          </div>
        </div>
        <span style="background:${p.call};color:${payload.theme === 'alto-contraste' ? '#111728' : '#fff'}" class="w-9 h-9 rounded-full flex items-center justify-center text-sm flex-shrink-0">📞</span>
      </div>`
    )
    .join('');

  preview.innerHTML = `
    <div style="background:${p.bg};color:${p.txt};min-height:100%" class="pb-6">
      <div style="background:${p.hdr};color:${p.hdrTxt}" class="px-4 pt-5 pb-4 rounded-b-3xl shadow">
        ${d.mostrarReloj ? `<div class="text-center text-2xl font-black mb-1">${nowStr}</div>` : ''}
        <div class="flex items-center gap-3">
          <div class="w-12 h-12 rounded-full overflow-hidden bg-white/20 flex items-center justify-center text-2xl flex-shrink-0">
            ${d.foto ? `<img src="${esc(d.foto)}" class="w-full h-full object-cover" />` : '👴'}
          </div>
          <div class="min-w-0">
            <div class="text-[10px] font-extrabold uppercase opacity-80">Hola,</div>
            <div class="text-lg font-black truncate">${esc(d.nombre || 'Abuelo/a')}</div>
            ${d.telefono ? `<div class="text-xs font-bold opacity-90">📱 ${esc(d.telefono)}</div>` : ''}
          </div>
        </div>
      </div>

      <div class="p-3.5 space-y-4">
        <div class="space-y-2">
          <div class="text-xs font-black uppercase tracking-wider opacity-75">👨‍👩‍👧‍👦 Mi Familia</div>
          ${contactsHtml || '<div class="text-xs opacity-60">Agregá contactos familiares...</div>'}
        </div>

        <div class="space-y-2">
          <div class="text-xs font-black uppercase tracking-wider opacity-75">🚑 Emergencias</div>
          <div class="p-3 rounded-2xl bg-gradient-to-r from-red-600 to-red-700 text-white flex items-center justify-between shadow">
            <div>
              <div class="text-sm font-black">EMERGENCIAS</div>
              <div class="text-[11px] opacity-90">${esc(d.emergencia?.nombre || 'Ambulancia')} · ${esc(d.emergencia?.telefono || '107')}</div>
            </div>
            <span class="text-lg">📞</span>
          </div>
          ${d.clinica?.nombre ? `<div class="p-2.5 rounded-2xl bg-sky-700 text-white flex items-center justify-between text-xs font-black"><span>🏥 ${esc(d.clinica.nombre)}</span><span>📞</span></div>` : ''}
          ${d.medico?.nombre ? `<div class="p-2.5 rounded-2xl bg-emerald-700 text-white flex items-center justify-between text-xs font-black"><span>🩺 ${esc(d.medico.nombre)}</span><span>📞</span></div>` : ''}
        </div>

        <div style="background:${p.card};border:2px solid ${p.border};color:${p.txt}" class="rounded-2xl p-3 space-y-1.5 text-xs shadow-sm">
          <div class="font-black text-sm">🪪 Carnet de Obra Social</div>
          <div><strong>Obra Social:</strong> ${esc(d.carnet?.obraSocial || 'PAMI / Prepaga')}</div>
          ${d.carnet?.numeroCarnet ? `<div><strong>N° Carnet:</strong> ${esc(d.carnet.numeroCarnet)}</div>` : ''}
          ${d.carnet?.dni ? `<div><strong>DNI:</strong> ${esc(d.carnet.dni)}</div>` : ''}
          ${d.carnet?.sangre ? `<div><strong>Sangre:</strong> <span class="text-red-600 font-black">${esc(d.carnet.sangre)}</span></div>` : ''}
          ${d.carnet?.alergias ? `<div><strong>Alergias:</strong> ${esc(d.carnet.alergias)}</div>` : ''}
          ${d.carnet?.medicamentos ? `<div><strong>Medicamentos:</strong> ${esc(d.carnet.medicamentos)}</div>` : ''}
        </div>
      </div>
    </div>
  `;
}

// Save or update app
document.getElementById('appBuilderForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const statusEl = document.getElementById('builderStatus');
  statusEl.classList.add('hidden');

  const payload = collectFormData();
  const editId = document.getElementById('editAppId').value;

  try {
    let savedApp;
    if (editId) {
      const res = await api(`/api/apps/${editId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      savedApp = res.app;
    } else {
      const res = await api('/api/apps', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      savedApp = res.app;
    }

    await loadMyApps();
    resetBuilder();
    openQrModal(savedApp);
  } catch (err) {
    statusEl.textContent = err.message;
    statusEl.className = 'p-3.5 rounded-2xl bg-red-100 text-red-700 text-sm font-bold';
    statusEl.classList.remove('hidden');
  }
});

// ─── INIT & FIREBASE GOOGLE SIGN-IN ───────────────────────────────────────────
async function initFirebaseAuth(config) {
  try {
    const [{ initializeApp }, authMod] = await Promise.all([
      import('https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/11.4.0/firebase-auth.js'),
    ]);
    const fbApp = initializeApp(config);
    const auth = authMod.getAuth(fbApp);
    firebaseAuthInstance = auth;
    firebaseSignOutFn = authMod.signOut;

    const googleBlock = document.getElementById('googleAuthBlock');
    const googleBtn = document.getElementById('btnGoogleLogin');
    if (googleBlock) googleBlock.classList.remove('hidden');

    // Handle redirect fallback if popup was blocked
    authMod.getRedirectResult(auth).then(async (result) => {
      if (result?.user && !currentUser) {
        const idToken = await result.user.getIdToken();
        const loginRes = await api('/api/auth/firebase', {
          method: 'POST',
          body: JSON.stringify({ idToken }),
        });
        currentUser = loginRes.user;
        await enterDashboard();
      }
    }).catch(() => {});

    // Permanent session restoration via Firebase IndexedDB persistence
    authMod.onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser && !currentUser) {
        try {
          const idToken = await fbUser.getIdToken();
          const loginRes = await api('/api/auth/firebase', {
            method: 'POST',
            body: JSON.stringify({ idToken }),
          });
          currentUser = loginRes.user;
          await enterDashboard();
        } catch {
          // Ignore silent restore error
        }
      }
    });

    if (googleBtn) {
      googleBtn.addEventListener('click', async () => {
        clearAuthError();
        const provider = new authMod.GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        try {
          const result = await authMod.signInWithPopup(auth, provider);
          const idToken = await result.user.getIdToken();
          const loginRes = await api('/api/auth/firebase', {
            method: 'POST',
            body: JSON.stringify({ idToken }),
          });
          currentUser = loginRes.user;
          await enterDashboard();
        } catch (err) {
          if (err?.code === 'auth/popup-blocked') {
            await authMod.signInWithRedirect(auth, provider);
            return;
          }
          if (err?.code !== 'auth/popup-closed-by-user') {
            showAuthError(err.message || 'No se pudo iniciar sesión con Google.');
          }
        }
      });
    }
  } catch (err) {
    console.warn('Firebase Auth init skipped:', err);
  }
}

(async function init() {
  try {
    const [meRes, fbCfg] = await Promise.all([
      api('/api/auth/me').catch(() => ({ user: null })),
      api('/api/firebase-config').catch(() => ({ enabled: false })),
    ]);

    if (meRes.user) {
      currentUser = meRes.user;
      await enterDashboard();
    } else {
      renderAuthView();
    }

    if (fbCfg?.enabled && fbCfg?.config) {
      await initFirebaseAuth(fbCfg.config);
    }
  } catch {
    renderAuthView();
  }
})();
