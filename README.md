<p align="center">
  <img src="public/assets/coolest-projects-ar-logo.svg" alt="Coolest Projects Argentina 2026" width="320" />
</p>

<h1 align="center">App Abuelos · Coolest Projects Argentina 2026</h1>

<p align="center">
  <strong>Desarrollado por el grupo de CoderDojo del Parque Educativo Santa Isabel (Córdoba, Argentina)</strong>
</p>

<p align="center">
  <a href="https://app-abuelos-ar.vercel.app/">🌐 Abrir Plataforma en Vivo</a> ·
  <a href="https://app-abuelos-ar.vercel.app/app-abuela-rosa">📱 Ver Ejemplo (App Abuela Rosa)</a>
</p>

---

## 💡 Sobre el Proyecto

**App Abuelos** nace en el **CoderDojo del Parque Educativo Santa Isabel** para participar en **Coolest Projects Argentina 2026** con un objetivo claro: **ayudar a nuestros abuelos y adultos mayores a estar siempre comunicados y cuidados**, sin pantallas complicadas ni letras chiquitas.

Además de mostrar las aplicaciones originales creadas por las chicas y chicos del Dojo, esta plataforma funciona como un **Generador de PWAs (Progressive Web Apps) para Abuelos** para que cualquier familia pueda armar en pocos segundos su propia aplicación personalizada, obtener un enlace directo (por ejemplo `/app-abuela-rosa`) y su **código QR**, e instalarla en el celular del abuelo o la abuela como un ícono más en la pantalla de inicio.

---

## ✨ Qué incluye cada App generada

- **📞 Llamadas rápidas en 1 toque ("Mi Familia"):** botones extra grandes con nombre, parentesco y foto de hijos, hermanos y familiares cercanos (`tel:` directo).
- **🚑 Salud y Emergencias:** acceso urgente a Emergencias (`107` o servicio privado), Clínica u Hospital y Médico/a de cabecera.
- **🪪 Carnet de Obra Social y Salud:** siempre a mano con Obra Social / Prepaga, N° de Carnet / Afiliado, DNI, Tipo de Sangre, Alergias, Medicamentos que toma e Información Médica adicional.
- **🔐 Sesión permanente con Google (Firebase Auth):** cada persona ingresa en 1 clic con su cuenta de Google (o con correo y contraseña) para crear, editar y administrar todas sus apps de forma permanente.
- **🎲 Datos de ejemplo precargados:** listos para probar y generar una app en segundos durante el evento, o personalizarlos desde cero.
- **📲 Instalable como PWA + Modo Oscuro:** funciona en Android e iPhone con ícono propio, manifest dinámico por app y reloj grande en tiempo real.

---

## 🌟 Proyectos originales del grupo que inspiraron la plataforma

| Proyecto | Repositorio | Demo en vivo | Capturas reales |
| :--- | :--- | :--- | :---: |
| **App de Abuela Luisa**<br/>por `morenA-ship-it`<br/>*(Reloj gigante, estilo pastel, modo oscuro, emergencias 107 y carnet PAMI)* | [morenA-ship-it/Abuela_Luisa](https://github.com/morenA-ship-it/Abuela_Luisa) | [Abrir Demo](https://morena-ship-it.github.io/Abuela_Luisa/) | <img src="public/screenshots/luisa-1.png" width="120" alt="App Abuela Luisa - Familia" /> <img src="public/screenshots/luisa-2.png" width="120" alt="App Abuela Luisa - Carnet" /> |
| **App Eda (APP ABUELOS)**<br/>por `cocconiantonella13-dotcom`<br/>*(Alta legibilidad turquesa, fotos grandes de familiares, Vital, Hospital Italiano y medicación)* | [cocconiantonella13-dotcom/App_Eda](https://github.com/cocconiantonella13-dotcom/App_Eda) | [Abrir Demo](https://cocconiantonella13-dotcom.github.io/App_Eda/) | <img src="public/screenshots/eda-1.png" width="120" alt="App Eda - Familia" /> <img src="public/screenshots/eda-2.png" width="120" alt="App Eda - Carnet" /> |

---

## 🛠️ Tecnologías utilizadas

- **Frontend & PWA:** HTML5, Tailwind CSS, JavaScript modular, Service Worker (`public/sw.js`) y `manifest.json` dinámico por cada app creada.
- **Backend:** Node.js + Express (`src/app.js`, `src/viewerTemplate.js`) con renderizado en servidor para enlaces limpios (`/<slug>`).
- **Base de datos:** Neon Postgres (`@neondatabase/serverless`) en producción, con respaldo local en `node:sqlite` para desarrollo sin configuración.
- **Autenticación:** Firebase Authentication (Google Sign-In + Email/Password).
- **Despliegue:** Vercel (`https://app-abuelos-ar.vercel.app/`).

---

## 🚀 Cómo correrlo localmente

```bash
npm install
npm start
```

Luego abrí `http://localhost:3000` en tu navegador. Si querés conectarlo a Postgres y Firebase localmente, definí `DATABASE_URL`, `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID` y `FIREBASE_APP_ID` en un archivo `.env.local`.

---

<p align="center">
  <img src="public/assets/coderdojo-cba-icon.webp" alt="CoderDojo Córdoba" width="48" /><br/>
  Hecho con ❤️ por el grupo de <strong>CoderDojo · Parque Educativo Santa Isabel</strong> para <strong>Coolest Projects Argentina 2026</strong>.
</p>
