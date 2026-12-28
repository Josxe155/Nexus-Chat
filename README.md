<div align="center">

<img src="public/icons/nexus-192.png" alt="Logo de Nexus Chat" width="104" height="104" />

# Nexus Chat

**Tus conversaciones, en un solo lugar.**

Mensajería, llamadas y comunidad desde el navegador.<br />
Una interfaz adaptable a móvil, tablet y computadora.

[![Web](https://img.shields.io/badge/WEB-ABRIR%20NEXUS-20C472?style=for-the-badge&logo=firebase&logoColor=white)](https://nexus-chat-nc.web.app/)
[![React](https://img.shields.io/badge/REACT-18-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](package.json)
[![TypeScript](https://img.shields.io/badge/TYPESCRIPT-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](tsconfig.json)
[![Firebase](https://img.shields.io/badge/FIREBASE-HOSTING%20%2B%20DATOS-FFCA28?style=for-the-badge&logo=firebase&logoColor=20232A)](firebase.json)


[![WebRTC](https://img.shields.io/badge/LLAMADAS-WEBRTC-333333?style=for-the-badge&logo=webrtc&logoColor=white)](docs/CIFRADO-Y-LLAMADAS.md)
[![Estados](https://img.shields.io/badge/ESTADOS-24%20HORAS-20C472?style=for-the-badge)](#-el-proyecto)
[![Nexus AI](https://img.shields.io/badge/NEXUS%20AI-TEXTO%20%2B%20IMAGEN-9272FF?style=for-the-badge)](#ajustes-de-conversación-y-voz)
[![Archivos](https://img.shields.io/badge/ARCHIVOS-FOTOS%20%2B%20VIDEOS%20%2B%20DOCUMENTOS-3B82F6?style=for-the-badge)](#-el-proyecto)
[![Dispositivos](https://img.shields.io/badge/DISE%C3%91O-M%C3%93VIL%20%2B%20TABLET%20%2B%20PC-06B6D4?style=for-the-badge)](docs/DISENO-RESPONSIVE.md)
[![Actualización](https://img.shields.io/badge/ACTUALIZACI%C3%93N-MANUAL-F59E0B?style=for-the-badge)](#-comandos)
[![Acceso](https://img.shields.io/badge/ACCESO-GOOGLE%20%2B%20CORREO-EA4335?style=for-the-badge&logo=google&logoColor=white)](#-configuración)
[![Documentación](https://img.shields.io/badge/DOCUMENTACI%C3%93N-VER%20GU%C3%8DAS-64748B?style=for-the-badge&logo=readthedocs&logoColor=white)](docs/INDICE.md)

[![Comprobaciones](https://github.com/Josxe155/Nexus-Chat/actions/workflows/check.yml/badge.svg)](https://github.com/Josxe155/Nexus-Chat/actions/workflows/check.yml)
![Plataforma](https://img.shields.io/badge/PLATAFORMA-WEB-7C5CFC?style=flat-square)
![Diseño](https://img.shields.io/badge/DISE%C3%91O-RESPONSIVE-20C472?style=flat-square)
![Arquitectura](https://img.shields.io/badge/ARQUITECTURA-FIREBASE-FFCA28?style=flat-square)

[Ver la web](https://nexus-chat-nc.web.app/) · [Instalación](#-inicio-rápido) · [Configuración](#-configuración) · [Documentación](#-documentación)

El código de AdSense se carga en la [guía pública](https://nexus-chat-nc.web.app/guia.html). La portada incluye la metaetiqueta para verificar la propiedad del sitio. El archivo de vendedores autorizados se publica en [ads.txt](https://nexus-chat-nc.web.app/ads.txt).

</div>

---

## ✨ El proyecto

### Interfaz Nexus Chat · 26.102

La nueva interfaz se inspira en la organización de Telegram sin utilizar sus servidores ni sustituir la identidad de Nexus Chat. En teléfonos, la barra de Chats, Contactos, Ajustes y Perfil acompaña una lista de conversaciones, historias, carpetas y un menú de acciones. En computadoras, la columna de carpetas, la lista de conversaciones y el panel de chat aprovechan el espacio horizontal. Llamadas, grupos, canales, historial, mensajes, archivos y preferencias siguen usando los servicios originales de Nexus Chat.

Referencias oficiales de diseño: [Android 2026](https://telegram.org/blog/crafting-android-design-and-more), [carpetas y escritorio](https://telegram.org/blog/folders), [historias](https://telegram.org/blog/stories) y [Telegram Desktop](https://desktop.telegram.org/). Implementación independiente, sin incorporar el código fuente ni los iconos de Telegram. Las transiciones son ligeras y respetan la preferencia de movimiento; referencia oficial: [ahorro de energía y animaciones](https://telegram.org/blog/power-saving).

La interfaz móvil incluye búsqueda única, contactos ordenables, panel de perfil, QR y formularios. Mensajes guardados utiliza la propia conversación privada. La autoeliminación se puede desactivar o seleccionar de 1 a 365 días y afecta únicamente a mensajes nuevos; también requiere las reglas de Firestore actualizadas. Los stickers favoritos admiten la importación local gratuita desde archivos WebP, PNG, GIF y JPEG compatibles; no se conecta automáticamente al catálogo completo de Telegram ni se publica ninguna clave de su API. Incluye nueve imágenes de muestra distribuidas en el [repositorio de ejemplo de importación de Telegram Android](https://github.com/DrKLO/TelegramStickersImport), con su licencia y atribución en `public/stickers/telegram-samples/`.


Nexus Chat reúne conversaciones, archivos, estados, comunidades y llamadas en una aplicación web con identidad propia. Utiliza **React + TypeScript** para la interfaz y **Firebase** para autenticación, datos y publicación.

| 💬 Conversaciones | 📞 Voz y video | 🌐 En cualquier pantalla |
| :--- | :--- | :--- |
| Chats personales y grupos, respuestas, reacciones y mensajes destacados. | Llamadas con WebRTC y Metered como relé TURN cuando se necesita. | Interfaz adaptable a computadora, tablet y celular, directamente en el navegador. |

| 📎 Archivos y audio | 🟢 Estados y comunidad | 🤖 Nexus AI |
| :--- | :--- | :--- |
| Fotos, videos, documentos, notas de voz y visualización de archivos. | Estados, comunidades y controles de privacidad. Canales públicos con roles y seguimiento independiente. | Asistente con Groq y OpenRouter; creación de imágenes con Pollinations. |

> [!NOTE]
> Es un proyecto en desarrollo. Las funciones dependen de los permisos del navegador, la conexión y las cuotas de los proveedores. El alcance y las diferencias pendientes se describen en [PENDIENTES-WHATSAPP.md](docs/PENDIENTES-WHATSAPP.md).

Los siguientes bloques de trabajo incluyen Ajustes, información de contacto, copias y restauración, y pruebas físicas de multimedia. El estado y los criterios de cierre están en [la lista de pendientes](docs/PENDIENTES-WHATSAPP.md#prioridades-del-9-de-noviembre-de-2026).

La corrección **v26.101.3** endurece las reglas de ajustes privados y vincula las vistas previas de chats con mensajes reales. Protege el resumen de los temporales al editarlos y corrige la edición o eliminación administrativa del último mensaje. **Las claves privadas de servicios incluidas en JavaScript siguen siendo un impedimento para una apertura pública sin restricciones.** [Auditoría de reglas y límites](docs/AUDITORIA-REGLAS-26.101.3.md). La recuperación de almacenamiento y errores de la entrega anterior se conserva: [producción temporal](docs/PRODUCCION-TEMPORAL-26.101.2.md).

La corrección **v26.101.1** añade los índices que faltaban al abrir el historial y corrige la recuperación de errores y solicitudes simultáneas de paginación. Incluye una revisión de Ajustes, voz, emojis, contactos, dashboard y permisos. [Causa, pruebas y límites](docs/AUDITORIA-26.101.1.md).

La versión **v26.101.0** recuerda la cuenta y la opción de sincronizar contactos con Google. Usa el permiso del proveedor Google de Firebase y People API, evitando el recorrido de Apps Script con varias cuentas. [Comportamiento, autorización y pruebas pendientes](docs/CONTACTOS-PERSISTENTES-26.101.0.md).

La corrección **v26.100.3** evita agotar la asignación de números de Nexus en planes móviles estrechos, manteniendo la validación internacional y las reservas existentes.

La corrección **v26.100.2** permite cerrar o reintentar la revisión de permisos y evita que respuestas tardías vuelvan a bloquearla. Añade recuperación manual de la conexión de contactos y explica el límite de Apps Script con varias cuentas. [Alcance y verificación](docs/PERMISOS-Y-CUENTAS-26.100.2.md).

La corrección **v26.100.1** mejora la tipografía de «Nexus Chat» en el encabezado del celular con Outfit alojada localmente; respeta los colores de cada tema y conserva los controles. [Licencia de la fuente](public/fonts/Outfit-OFL.txt).

La versión histórica **v26.100.0** conectaba Nuevo/Editar contacto con Apps Script y comprueba el retorno a la cuenta de Nexus, sin transferir tokens OAuth al navegador. El propietario confirmó la revisión 3 del script. [Implementación, pruebas y validación real pendiente](docs/CONTACTOS-APPS-SCRIPT-26.100.0.md).

## Vista previa

Capturas de la aplicación con **datos ficticios de demostración**. No incluyen conversaciones ni fotos personales del propietario.

![Chat de escritorio con fondo continuo y barra de escritura redonda](docs/images/desktop-chat.jpg)

| Grabación activa | Grabación pausada y preescucha |
| --- | --- |
| ![Barra redonda de grabación sobre fondo transparente](docs/images/desktop-recording.jpg) | ![Preescucha sin un segundo fondo negro](docs/images/desktop-preview.jpg) |

## 🎞️ Expresiones en Nexus Web

| GIFs · GIPHY | Stickers · KLIPY | Visor de stickers |
| :--- | :--- | :--- |
| Búsqueda por categorías y cuadrícula de resultados animados. | Cuadrícula de cinco columnas, búsqueda y acceso a crear stickers. | Vista amplia con remitente, fecha y acciones del mensaje. |
| Seleccionar abre una revisión con comentario y miniatura; se envía al pulsar la flecha. | Los favoritos guardados se encuentran en la pestaña visible Favoritos de este navegador. | Responder, destacar, fijar cuando hay permiso, eliminar y reenviar. El sticker se amplía desde el chat al abrirlo. Añadir o quitar favoritos vuelve al chat con una transición, sin mensajes de confirmación; respeta movimiento reducido. |

Esta distribución es exclusiva de computadora. Nexus Messenger conserva sus pantallas móviles. Se usan los datos reales del chat y del proveedor; no se inventan nombres de paquetes de stickers.

La actualización **v26.99.0** sustituye el modelo local de voz por audio remoto en español, sin descargar un motor. El texto leído se envía a Google. [Implementación y límites](docs/VOZ-GOOGLE-26.99.0.md).

La actualización **v26.98.0** identifica el país con permiso también en computadora y corrige la reutilización del modelo de voz y el reinicio de preparación. [Implementación y pruebas reales](docs/PAIS-Y-VOZ-26.98.0.md).

La actualización **v26.97.1** incorpora caducidad protegida por reglas, retención de invitados inactivos, progreso real de voz y perfiles sin usuario automático. [Alcance, pruebas y límites](docs/ACTUALIZACION-MASIVA-26.97.0.md).

La actualización **v26.96.0** aplica las referencias del saludo de chat, el aviso de mensajes temporales y nuevo contacto en celular. «Cambiar duración» abre el selector correspondiente; el país muestra código/prefijo sin bandera y la sincronización muestra el correo únicamente en sesiones que lo permiten. [Alcance y comprobaciones](docs/REFERENCIAS-CHAT-CONTACTO-26.96.0.md).

La corrección **v26.95.1** repara la navegación de Ajustes al cambiar el tamaño, unifica avisos transitorios y endurece perfiles públicos, identidad, presencia antigua y multimedia en las reglas. Incluye pruebas de permisos y un informe con los límites que siguen pendientes. [Revisión general y auditoría](docs/AUDITORIA-26.95.1.md).

La actualización **v26.95.0** reemplaza el silencio del audio recibido por selección real de salida en llamadas, ajusta los controles de celular según las referencias y centraliza los avisos de pestañas en segundo plano en el service worker. Las notas de voz incorporan controles de Media Session. [Alcance, pruebas y límites de navegador](docs/LLAMADAS-Y-SEGUNDO-PLANO-26.95.0.md).

La corrección **v26.94.2** conserva los bloques descargados de voz y continúa desde el avance guardado al reintentar; el modelo sigue pesando unos 92 MB. [Descarga reanudable y límites](docs/DESCARGA-VOZ-REANUDABLE.md).

La corrección **v26.94.1** limita la preparación inicial de voz a dos minutos, muestra progreso y aísla la pintura de informes. [Estado actual, verificación y pendientes](docs/ESTADO-ACTUAL-NEXUS.md).

La versión **v26.94.0** sustituye meSpeak por KokoroJS para leer respuestas e informes con una voz neuronal española. La síntesis ocurre en el navegador y la primera lectura necesita descargar el modelo. [Funcionamiento, requisitos y comprobaciones](docs/VOZ-KOKOROJS.md).

La corrección **v26.93.1** permite confirmar propuestas escribiendo solo **CONFIRMAR** y mejora la recuperación del acceso al dashboard con renovación de sesión y reintentos limitados. [Funcionamiento y comprobaciones](docs/CONFIRMACION-Y-ACCESO-26.93.1.md).

La versión **v26.93.0** incorpora la pantalla de cuenta bloqueada, búsquedas y cambios auditados de mensajes, análisis real de imágenes, audio, video y PDF desde Nexus Assistant, y variantes del icono oficial sin fondo cuadrado. [Alcance, límites y comprobaciones](docs/CAPACIDADES-ASSISTANT-26.93.0.md).

La versión **v26.92.0** prepara nuevas cuentas de invitado con correo técnico y contraseña aleatoria recuperables únicamente con acceso IAM a Firestore. Permite volver a la misma cuenta desde el formulario actual de correo y contraseña, sin un menú adicional. [Procedimiento, límites y borrado de treinta días pendiente](docs/INVITADOS-CREDENCIALES.md).

La versión **v26.91.1** añade cambio entre cámara frontal y trasera en la cámara normal y en videos instantáneos, antes y durante la grabación cuando el navegador lo permite. Conserva el audio, el contador y la revisión antes de enviar. [Funcionamiento, fuente oficial y comprobaciones](docs/CAMARA-TRASERA-VIDEOS.md).

La versión **v26.90.0** añade **Adjuntar → Pegar imagen** en celular. Las imágenes del portapapeles pasan por la revisión existente y requieren confirmar el envío; el texto escrito se conserva. [Compatibilidad, privacidad y comprobaciones](docs/PORTAPAPELES-IMAGENES.md).

La revisión **v26.89.0** aplica los plazos oficiales de edición y eliminación de mensajes, añade la retirada y renuncia de administradores y la revocación de invitaciones de canales, corrige acciones que dependían indebidamente de las reacciones y separa los votos personales de los recuentos en las nuevas encuestas que ocultan nombres. Incluye su limpieza cuando el mensaje ya no existe. [Auditoría, fuentes oficiales, alcance de las pruebas y pendientes](docs/AUDITORIA-WHATSAPP-26.89.0.md). No certifica equivalencia completa con WhatsApp ni pruebas en dispositivos físicos.

La corrección **v26.88.1** contrasta los apartados móviles con artículos e ilustraciones oficiales de WhatsApp y corrige Novedades, canales, grabación y visor de estados, ocultamiento y contador de Archivados. [Fuentes, diferencias corregidas y pendientes](docs/CORRECCION-REFERENCIAS-OFICIALES-26.88.1.md).

La versión **v26.88.0** actualiza Novedades, canales, estados, llamadas, búsqueda y archivados de celular según las 55 capturas recibidas; ajusta los tonos oscuros y añade permisos transaccionales para canales. [Correspondencia de referencias, comprobaciones y pendientes](docs/REFERENCIAS-NOVEDADES-2026-11-10.md). Los chats restringidos protegen la vista en este navegador y no sustituyen las reglas de acceso a los datos.

La versión **v26.87.0** añade la sincronización opcional de contactos Nexus con Google People API desde el navegador: consentimiento de la cuenta, creación/actualización sin números telefónicos ficticios y conservación de los datos ajenos del contacto. [Funcionamiento, configuración y verificación](docs/GOOGLE-CONTACTOS.md). Incluye los accesos QR de Contactos/Nuevo contacto, el selector de país con bandera y búsqueda y la retirada de la sincronización telefónica. [Recorrido y fuentes](docs/NUEVO-CONTACTO.md).

La versión **v26.86.0** aplica las referencias de Contactos en celular, incorpora los formularios de grupo/comunidad/evento y corrige el chat bloqueado, sus avisos privados y las acciones de eliminar, archivar y desbloquear. Consulta [la correspondencia de las 15 capturas, los límites y los pendientes](docs/REFERENCIAS-CONTACTOS-Y-BLOQUEO.md).

La corrección **v26.85.2** repara los bloqueos residuales de limpieza inmediata, renueva las ejecuciones activas y conserva mensajes guardados y sus archivos. También corrige avisos e historial local del dashboard. Consulta [las correcciones y pruebas](docs/DASHBOARD-LIMPIEZA.md).

La corrección **v26.85.1** elimina preparativos de una integración descartada y referencias obsoletas del acceso. Mantiene los métodos de acceso y el formulario de contactos vigentes.

La versión **v26.85.0** abre Nuevo contacto directamente, resuelve números internos de Nexus o usuarios, conserva alias privados y solo abre un chat tras una coincidencia válida. Consulta [el recorrido, las fuentes y los límites de sincronización](docs/NUEVO-CONTACTO.md).

La corrección **v26.84.1** cubre las franjas de fondo al grabar o abrir emojis y conserva la paleta activa en esos controles. Consulta [el recorrido de revisión y sus límites](docs/REVISION-GENERAL-SUPERFICIES.md).

La versión **v26.84.0** reorganiza Info. de contacto en celular y conecta conservados, silencio, duración, almacenamiento local y grupos compartidos. Consulta [el alcance y los pendientes](docs/INFO-CONTACTO-REFERENCIAS.md).

## ⚙️ Ajustes en celular

**v26.82.0** sustituye los subapartados de Cuenta con las referencias recibidas: informes separados, contraseña, correo, nombre de usuario y cierre de sesión. Los recorridos sin referencia y la activación de Drive siguen pendientes. Consulta [la correspondencia, funciones y verificación](docs/REFERENCIAS-CUENTA-DRIVE.md).

La versión **v26.81.0** reorganiza Cuenta, incorpora recuperación de contraseña y verificación del correo y corrige la geometría compartida de flechas y botones de Ajustes. Consulta [el alcance y las comprobaciones](docs/CUENTA-Y-ALINEACION-AJUSTES.md).

La vista de celular reúne Apariencia, Privacidad, Chats, Notificaciones, Almacenamiento y datos, Accesibilidad y Ayuda y comentarios en pantallas y diálogos adaptados al ancho del teléfono. Los colores, los iconos de pestaña y el horario de enfoque están disponibles sin suscripción.

Las opciones de descarga usan el perfil de red cuando el navegador lo informa y la regla general en los demás casos. La vibración, el límite de datos de llamadas y el icono de pestaña dependen de las funciones admitidas por el navegador. «Liberar espacio» administra copias de archivos guardadas localmente. El historial permite exportar, archivar, vaciar o quitar conversaciones del historial propio.

## 📞 Llamadas y avisos en el navegador

Las llamadas directas dan un margen de 18 segundos para que vuelva un participante que se desconecta de la señalización. Si la conexión vuelve, Nexus vuelve a registrar su presencia y reintenta restablecer la comunicación cuando hace falta. El cambio entre cámaras conserva o restaura la anterior si la otra no se puede abrir.

Cuando las vistas previas están desactivadas, los avisos de mensajes usan el nombre de Nexus y un texto genérico. Los avisos de llamada pueden volver a la pestaña que está recibiendo la llamada. Los avisos dependen de los permisos del navegador y de que Nexus siga ejecutándose.

## 🔒 Visualización única y mensajes temporales

En Nexus Messenger puedes marcar una foto o un video individual para **visualización única** desde la revisión del archivo. La apertura se registra por cuenta. El archivo queda fuera del visor normal, la galería, el reenvío y la exportación de chats. El navegador todavía permite capturar el contenido mientras se muestra.

Si otra persona quiere conservar un mensaje temporal, Nexus envía una solicitud dentro del chat. La caducidad sigue corriendo hasta que el remitente apruebe. Si rechaza la solicitud o revoca lo que otra persona conservó, queda bloqueada una nueva solicitud para ese mensaje.

## 📣 Nexus Chat Oficial

Desde la versión **v26.104**, el chat de novedades y avisos se retira de la lista de conversaciones en celular, tablet y computadora. El panel privado [`/dashboard.html`](https://nexus-chat-nc.web.app/dashboard.html) conserva sus funciones administrativas, registros originales y controles de autorización; no se elimina ningún registro.

El **Dashboard · Nexus Chat** organiza el panel en Resumen, Reportes, Avisos, Mantenimiento, Informes y Nexus Assistant. Permite consultar recuentos de actividad y almacenamiento, revisar reportes de mensajes y descargar un informe en HTML o escucharlo en español. La lectura utiliza [audio remoto en español](docs/VOZ-GOOGLE-26.99.0.md), sin modelo local: el texto que se lee se envía al servicio de voz de Google y requiere conexión. Para redactarlo, Nexus AI recibe cifras agregadas, fechas y el estado del plan mensual. El informe también se puede preparar directamente a partir de esas cifras. Nexus Assistant utiliza Gemini y consulta los datos de Nexus desde una conversación privada del dashboard. Puede preparar creaciones, actualizaciones y eliminaciones en Firestore y Realtime Database, planificar limpiezas y ejecutar órdenes directas o propuestas confirmadas por texto. Las autorizaciones de administración y los registros de auditoría permanecen protegidos. El historial del asistente se guarda únicamente en este navegador. La clave se define en la configuración local de servicios que se usa al compilar Hosting. El repositorio mantiene la plantilla sin credenciales. La barra inferior de Nexus Assistant incluye lectura remota en español, sin depender de las voces instaladas del navegador. El bloqueo de aplicación se configura desde Privacidad y se aplica en ese navegador. El historial se consulta por páginas. La edición administrativa se aplica mediante comandos comprobados y conserva el registro del texto anterior. Las tarjetas abren listas paginadas y la gráfica permite consultar cada fecha en hora de Ecuador. Reportes separa mensajes de contactos, grupos y canales. Mantenimiento controla el aviso público y permite ejecutar una limpieza inmediata con confirmación sin mover la fecha del plan mensual.

## 🧩 Tecnología

| Capa | Tecnología | Función |
| :--- | :--- | :--- |
| Interfaz | React 18 · TypeScript · Vite | Componentes, navegación y compilación. |
| Acceso | Firebase Authentication | Inicio de sesión y recuperación de cuentas. |
| Conversaciones | Cloud Firestore | Perfiles, chats, mensajes, preferencias y permisos. |
| Tiempo real | Firebase Realtime Database | Presencia, señalización y archivos fragmentados. |
| Publicación | Firebase Hosting | Entrega de la web mediante HTTPS. |
| Llamadas | WebRTC · Metered | Comunicación de voz y video; relé TURN. |
| Inteligencia artificial | Groq · OpenRouter | Asistente y procesamiento de las solicitudes autorizadas. |

**La web no necesita un servidor Node.js propio en producción.** El panel privado `/dashboard.html` ejecuta acciones directamente con Firebase desde el navegador autorizado; no usa GitHub Actions ni un servidor externo.

## 🚀 Inicio rápido

**Requisitos:** Node.js 22 o posterior, npm y Git.

```sh
git clone https://github.com/Josxe155/Nexus-Chat.git
cd Nexus-Chat
npm ci
npm run dev
```

Abre **http://localhost:3000**.

La instalación crea `src/public-services.json` desde la plantilla si el archivo todavía no existe. Si instalaste con los scripts deshabilitados, ejecuta `npm run setup`.

## ⚙️ Configuración

| Archivo | Qué debes configurar | ¿Se sube a Git? |
| :--- | :--- | :---: |
| `src/public-services.json` | Claves de Gemini (dashboard), Groq, OpenRouter, Metered, GIPHY, KLIPY y Pollinations. | **No** |
| `src/public-services.example.json` | Plantilla sin claves para crear la configuración local. | Sí |
| `firebase-applet-config.json` | Identificadores públicos de tu proyecto Firebase. | Sí |
| `.firebaserc` · `firebase.json` | Proyecto de destino y sitio de Hosting. | Sí |
| `firestore.rules` · `database.rules.json` | Permisos de acceso a los datos. | Sí |

<details>
<summary><strong>Configurar IA, transcripción y llamadas</strong></summary>

Para GIFs y stickers configura también `giphyKey` y `klipyKey`. Los paquetes predeterminados se retiraron.

Completa los campos de `src/public-services.json` con tus propias claves y los datos del proveedor. Sin esa configuración, la copia puede compilar, pero las funciones que dependen de esos servicios no estarán plenamente disponibles.

- **Groq:** asistente y transcripción de audio.
- **OpenRouter:** alternativa para el asistente.
- **Metered:** credenciales TURN para mejorar la conectividad de las llamadas.

Excluir las claves de Git **no las oculta en la web compilada**: cualquier clave utilizada desde el navegador puede extraerse de los archivos o de las solicitudes de la aplicación.

</details>

<details>
<summary><strong>Usar un proyecto Firebase diferente</strong></summary>

El repositorio contiene los identificadores públicos del proyecto Nexus existente. Para publicar una copia independiente, reemplaza:

1. La configuración de `firebase-applet-config.json`.
2. El proyecto de `.firebaserc`.
3. El sitio de Hosting de `firebase.json`.

Configura los proveedores de Authentication, los dominios autorizados, las reglas y los índices en tu propio proyecto. Publicar en el proyecto existente requiere una cuenta autorizada.

</details>

## 🛠️ Comandos

| Comando | Acción |
| :--- | :--- |
| `npm ci` | Instala las dependencias del archivo de bloqueo y prepara la configuración local. |
| `npm run setup` | Crea la configuración local si todavía no existe. |
| `npm run dev` | Inicia la web de desarrollo en el puerto 3000. |
| `npm run lint` | Comprueba los tipos de TypeScript. |
| `npm run build:hosting` | Compila la web y genera el manifiesto de actualización. |
| `npm run preview` | Permite revisar una compilación local. |

La versión **v26.80.0** añade a la cabecera móvil de Ajustes el fondo de dibujos de la referencia, con la barra transparente y el corte en la mitad del avatar. Consulta [la implementación y su verificación](docs/CABECERA-AJUSTES-MOVIL.md). La corrección **v26.79.5** acota Nexus Assistant a la gestión operativa de datos, protege cuentas y datos sensibles y mejora las órdenes naturales. Consulta [el alcance vigente](docs/ALCANCE-NEXUS-ASSISTANT.md). La corrección **v26.79.4** vincula el acceso administrativo al UID y correo verificado del propietario guardados en Firebase y corrige los encabezados Markdown. Consulta [la verificación de identidad y formato](docs/SEGURIDAD-PROPIETARIO.md). La corrección **v26.79.3** retira la entrada por voz de Nexus AI y Nexus Assistant. La corrección **v26.79.2** amplía las consultas y respuestas de Nexus Assistant a 500 líneas, continúa automáticamente las respuestas incompletas y mejora la lectura larga en español. La versión **v26.79.0** incorpora Nexus Assistant con historial local, dictado por sesión, avisos de tres segundos y herramientas generales de administración mediante órdenes y propuestas por texto. La corrección **v26.78.1** conserva las comillas y los símbolos incompletos y corrige la negrita y el código en chats y respuestas de IA. La versión **v26.78.0** convierte Modo IA en un chat sencillo, añade comandos de edición con auditoría y síntesis local en español. La revisión **v26.76.2** migra el Modo IA del dashboard a Gemini, permite usar las voces en español del sistema y renueva el logo y los favicons. El asistente general mantiene OpenRouter como alternativa. Consulta [la preparación y verificación en Codex Cloud](docs/CODEX-CLOUD.md) para conocer las pruebas y los accesos pendientes.

### Indexación y prueba local

El sitemap enumera únicamente la portada y la guía. Hosting devuelve la aplicación para enlaces de perfil y un 404 para rutas desconocidas. Los perfiles, el panel, el retorno de contactos y la página de error llevan la cabecera `X-Robots-Tag`. Los enlaces con parámetros en la raíz añaden `noindex` al cargar el documento porque Hosting aplica cabeceras por ruta. El rastreador debe poder leer estas señales. La protección de los datos depende de la autenticación y las reglas de acceso.

Después de `npm run build:hosting`, con Chromium, `playwright-core` y Firebase CLI disponibles, ejecuta la comprobación sin desplegar.

```sh
firebase emulators:exec --only hosting --project demo-nexus "node test-ui/hosting-seo.cjs"
```

## ☁️ Publicación en Firebase

```sh
npm run lint
npm run build:hosting
npx firebase-tools login
npx firebase-tools deploy --only hosting,firestore:rules,firestore:indexes,database --project nexus-chat-56d9d
```

El sitio publicado es **[nexus-chat-nc.web.app](https://nexus-chat-nc.web.app/)**. La carpeta generada es `dist/`; sus archivos y las dependencias no se versionan.

### Versión de la web

**Ajustes → Acerca de la web** muestra la versión que está abierta en el navegador y permite buscar actualizaciones. Se define en [src/webVersion.json](src/webVersion.json), y la compilación la incluye en `release.json` junto con su identificador técnico.

La numeración de 2026 empieza en `26.1`. Se contaron 73 versiones distintas publicadas en el canal público de Nexus Chat hasta el 8 de noviembre de 2026, antes de esta entrega `26.74`. Sube el segundo número con cada nueva implementación pública. Usa un tercer número para una corrección de la versión en curso, como `26.74.1`. Los despliegues de prueba quedan fuera.

La versión **26.75** renueva la portada móvil de Ajustes, añade búsqueda y organiza el perfil, la foto y la sección Info. Desde el botón QR se puede compartir un contacto de Nexus, escanearlo con la cámara o galería y sustituir el código anterior. Las funciones de QR de contacto requieren sesión y conexión. Los enlaces de Nexus abren una confirmación antes de iniciar un chat.

La versión **26.75.2** mantiene separadas la privacidad y la edición de Info. El editor respeta la caducidad y un QR que se restablece en otra sesión se reemplaza en la pantalla abierta. Al aplicar mensajes temporales se muestran los chats que permiten ese cambio.

Consulta el procedimiento completo en [INSTRUCCIONES-FIREBASE-HOSTING.md](docs/INSTRUCCIONES-FIREBASE-HOSTING.md).

## 🔐 Privacidad y alcance

| Aspecto | Estado actual |
| :--- | :--- |
| Transporte | HTTPS para la web y las conexiones con Firebase. |
| Acceso a conversaciones | Reglas de Firebase para participantes, seguidores de canales y administración autorizada. |
| Mensajes y archivos nuevos | **Sin cifrado de extremo a extremo. Firebase puede acceder a su contenido.** |
| Historial cifrado anterior | Se conserva su lector y la importación/exportación de copias. Requiere sus claves originales. |
| Cámara y micrófono | Requieren permisos y un contexto seguro del navegador. |
| Instalación y vinculación | No se ofrece instalación como aplicación ni vinculación multidispositivo. |
| Repositorio | Sin claves de proveedores, cuentas de servicio ni datos de usuarios. |

La pérdida de las claves originales del historial cifrado anterior no permite reconstruir su contenido. Consulta [CIFRADO-Y-LLAMADAS.md](docs/CIFRADO-Y-LLAMADAS.md) para conocer el modelo de seguridad vigente.

## 📂 Estructura

```text
Nexus-Chat/
├── .github/workflows/             Comprobaciones de TypeScript y compilación
├── assents/                       Recursos gráficos del proyecto
├── docs/                          Guías, revisiones e índice de documentación
├── public/                        Iconos, emojis, sonidos y archivos estáticos
├── scripts/                       Desarrollo, configuración y compilación
├── src/                           Interfaz y lógica de la aplicación
│   └── public-services.example.json
├── firebase-applet-config.json    Configuración pública de Firebase
├── firebase.json                  Configuración de Hosting y servicios
├── firestore.rules               Reglas de Firestore
├── firestore.indexes.json         Índices de consultas
├── database.rules.json            Reglas de Realtime Database
└── package.json                   Dependencias y comandos
```

## 📚 Documentación

| Guía | Contenido |
| :--- | :--- |
| [Panel de acciones](docs/DASHBOARD.md) | Google o contraseña de la misma identidad, estadísticas, limpieza mensual y acciones locales sin backend. |
| [Referencias de GIFs y stickers](docs/GIFS-STICKERS-ESCRITORIO.md) | Revisión de envío, cuadrículas y visor de stickers en computadora. |
| [GIFs y stickers](docs/GIPHY-Y-KLIPY.md) | GIFs con GIPHY y stickers con KLIPY; configuración y cuotas. |
| [Móvil y proveedores](docs/SEGUIMIENTO-MOVIL-Y-PROVEEDORES.md) | Envíos consecutivos, teclado, emojis, actualización manual y claves de GIFs. |
| [Interfaz de escritorio](docs/REFERENCIA-ESCRITORIO-ADJUNTOS.md) | Vistas de adjuntos, selectores, formularios y separación de dispositivos. |
| [Publicar la web](docs/INSTRUCCIONES-FIREBASE-HOSTING.md) | Preparación y despliegue en Firebase. |
| [Estado de las funciones](docs/ESTADO-FUNCIONES.md) | Funciones y condiciones de la entrega. |
| [Seguridad y llamadas](docs/CIFRADO-Y-LLAMADAS.md) | Protección de datos, historial y comunicaciones. |
| [Actualizaciones y errores](docs/ACTUALIZACIONES-Y-ERRORES.md) | Actualización manual y pantallas de error. |
| [Alcance y pendientes](docs/PENDIENTES-WHATSAPP.md) | Diferencias, limitaciones y trabajo pendiente. |
| [Referencias de interfaz](docs/REVISION-REFERENCIAS-WHATSAPP.md) | Referencias consultadas para la experiencia de uso. |

## 🔄 Mantenimiento

| Estabilidad | Comportamiento |
| --- | --- |
| Actualizaciones | Descarga manual con bytes medidos, pausa, guardado local y continuación. Aviso persistente en móvil y computadora; también accesible desde Ajustes → Chats. |
| Limpieza mensual | Plan activable desde el [dashboard](docs/DASHBOARD.md), con revisión previa y aviso visible únicamente en los tres días anteriores. Requiere el panel abierto; conserva cuentas, perfiles y grupos. No se activa hasta que el propietario lo elija. |
| Rendimiento | Las ondas de audio se calculan al acercarse a la pantalla; los audios inactivos evitan renders en cada avance de reproducción. |
| GIF y stickers | Búsquedas con tiempo de espera; favoritos locales con recuperación de registros válidos. |


Los cambios de Nexus Chat se guardan también en este repositorio. GitHub Actions ejecuta las comprobaciones de TypeScript y compilación en cada subida y pull request. **Esto no publica automáticamente en Firebase.**

---

<div align="center">

**Nexus Chat** · Conversaciones con identidad propia.

Proyecto independiente, sin afiliación con WhatsApp ni Meta.<br />
Las licencias de terceros incluidas con los recursos deben conservarse.

</div>

## Experiencia actual

### Ajustes de conversación y voz

Menús propios para escritorio y móvil, selección de mensajes, reacciones, notas de voz con pausa y preescucha, y avisos que respetan las preferencias. En escritorio, el fondo del chat continúa detrás de las barras: el contenedor exterior es transparente y solo la cápsula lleva color.

### Acciones de mensajes

En el fondo del historial, el clic derecho permite seleccionar mensajes o cerrar el chat. Dentro de una burbuja abre las acciones de ese mensaje.

| Capacidad | Condición |
| --- | --- |
| Conservar mensajes | En móvil, los participantes pueden conservar mensajes temporales vigentes. La limpieza mensual sigue su calendario. |
| Notificaciones | Con la página ejecutándose. Los avisos nativos requieren permiso; no hay un servicio conectado para entregar push con el navegador cerrado. |
| Cámara y micrófono | Requieren autorización y un navegador compatible. |
| Comprobaciones | Tipos, compilación y enlaces locales de documentación mediante GitHub. Las pruebas visuales usan datos ficticios y micrófono simulado. |

[Historial de revisiones de interfaz](docs/HISTORIAL-INTERFAZ.md) · [Índice de documentación](docs/INDICE.md)

## Estado de la revisión móvil

Se retiran los porcentajes globales anteriores: no tenían una medición reproducible. El seguimiento distingue pruebas realizadas y límites pendientes.

| Apartado | Verificado en navegador | Pendiente |
| --- | --- | --- |
| Voz móvil | Toque para grabar con manos libres, deslizar hacia arriba para bloquear o hacia la izquierda para descartar con animación. La grabación bloqueada se elimina al instante. | Teléfonos físicos y variaciones de permisos del sistema. |
| Selección | Barra superior, franja verde, reacciones, menús propios/recibidos y selección múltiple. | Validación de uso prolongado en dispositivos físicos. |
| Mensajes nuevos | Lotes de 50, historial anterior, mensajes propios y ventana limitada de historial. | Pruebas de carga con tráfico real sostenido. |
| Permisos | Los participantes pueden conservar mensajes temporales visibles. El remitente o quien conservó el mensaje pueden restaurar su vencimiento. | La acción depende del tipo de mensaje y del acceso al historial. |
| Reportes de mensajes | El panel privado muestra el texto y los datos del mensaje seleccionado. El bloqueo del remitente es opcional. | Los reportes guardan el nombre del adjunto cuando existe. |

[Detalle de selección y voz](docs/REVISION-MOVIL-SELECCION-Y-VOZ.md) · [Contacto e identidad](docs/ACTUALIZACION-MOVIL-2026-11-06.md).

### Numeración de versiones

Nexus usa `vAA.N.C`. `AA` son los dos últimos dígitos del año, `N` identifica la actualización general de ese año y `C` cuenta sus correcciones, hasta 5. Por ejemplo, `v27.100.5` es la quinta corrección de la actualización 100 de 2027. La comprobación y descarga se abren en **Acerca de la web**.

La corrección **v26.101.4** permite eliminar el chat de avisos de Nexus de la lista personal desde sus opciones. La preferencia se sincroniza con la cuenta; los avisos originales y las listas de otros usuarios se conservan.

La corrección **v26.101.5** añade «Eliminar chat» al menú dentro del chat oficial abierto; al confirmar vuelve a la lista. Cancelar o fallar el guardado conserva la pantalla.

### Revisión visual móvil 26.104

La navegación móvil prioriza las referencias de Telegram Android: fuente Roboto (licencia SIL OFL, en `public/fonts/Roboto-OFL.txt`), encabezado, menú de cinco entradas, contactos y ajustes ordenados. La sección Funciones de Nexus conserva accesos adicionales. Las estrellas y regalos monetarios no están implementados; no se solicita ningún pago. El panel administrativo no se modifica.

### Auditoría de pantallas y menús

[Auditoría de interfaz 26.105](docs/AUDITORIA-INTERFAZ-26.105.md): comparación con las referencias oficiales de Telegram, comprobación de límites en Chromium y ajustes de teclado y navegación.

[Avance por plataforma 26.106](docs/AVANCE-INTERFAZ-26.106.md): criterios de evaluación, navegación lateral y paleta de escritorio, contactos y ajustes, comprobaciones de paridad.


[Mensajes guardados 26.107](docs/MENSAJES-GUARDADOS-26.107.md): aspecto propio, menú específico y enlace de acceso sin identificadores personales.


[Tabletas y limpieza visual 26.108](docs/TABLETAS-Y-LIMPIEZA-26.108.md): modo dividido opcional, estilos compartidos y eliminación de reglas visuales obsoletas.

[Llamadas y movimiento 26.109](docs/LLAMADAS-Y-MOVIMIENTO-26.109.md): lista de participantes y controles de llamada grupal, confirmación de salida y animación de envío.

[Teclado de escritorio 26.110](docs/TECLADO-ESCRITORIO-26.110.md): recorrer conversaciones, abrirlas con Enter y buscar mensajes sin ratón.

[Grupos y revisión final 26.111](docs/REVISION-INTERFAZ-26.111.md): avatares de emoji, selector de autoeliminación, corrección de llamadas minimizadas y alcance de la evaluación.

[Revisión de Ajustes y perfil 26.112](docs/REVISION-AJUSTES-26.112.md): submenús, color de perfil, nuevo chat y confirmación de portapapeles.

[Revisión de perfil y ajustes 26.113](docs/REVISION-PERFIL-Y-AJUSTES-26.113.md): presencia, iconos, perfil expandible, ajustes y catálogo libre.

La actualización **v26.114** adopta enlaces de perfil `/@nombredeusuario`, mantiene la compatibilidad de `/u/nombredeusuario` y añade acciones de compartir y copiar. [Revisión y alcance](docs/REVISION-ENLACES-26.114.md).

En la lista móvil de **Archivados**, mantén pulsado un chat o usa Mayús + F10 para iniciar la selección. Toca otros chats y elige **Desarchivar** en el menú. Durante seis segundos puedes pulsar **Deshacer** para restaurar la selección si su estado sigue intacto.

**v26.117** muestra un aviso de desarrollo exclusivo para la versión de escritorio. Continuar permite acceder durante la sesión de la pestaña; Salir cierra la ventana si el navegador lo permite o abandona Nexus Chat.

**v26.116** profundiza en la fidelidad visual de la lista de chats y el perfil propio. [Revisión visual](docs/REVISION-VISUAL-26.116.md).

**v26.115** revisa la fidelidad de QR, perfil, Cuenta, fondos, temas, contactos y ayuda con referencias nuevas. [Cambios y límites reales](docs/REVISION-VISUAL-26.115.md).
