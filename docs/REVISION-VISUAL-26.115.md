# Revisión visual Nexus Chat 26.115

La base de esta versión son las capturas del propietario: primero las vistas de perfil, ajustes, dispositivos, privacidad y ayuda; después las referencias de escáner QR, selector de foto, Cuenta, cambio de número, cumpleaños, usuario, canal, automatización, fondos, colores, temas y perfil expandido. No se almacenan en el repositorio fotografías, números, nombres, usuarios ni otros datos personales de las imágenes. El contenido ajeno al diseño queda fuera. La segunda entrega contiene 25 capturas en tres archivos: conversación, perfil de contacto, notificaciones, adjuntos, stickers, emojis, GIF y reacción rápida. Se usan únicamente como guía visual privada; no se incluyen los archivos ni sus contenidos personales en GitHub, Firebase, fixtures o pruebas.

## Cambios verificables por pantalla

- QR: pantalla completa acorde al tema, tarjeta de código legible, cerrar, escanear, compartir y descargar; escáner negro con esquinas y botones circulares. Los permisos de cámara y linterna son reales y dependen del navegador/dispositivo. El fallo visto en la sesión antigua fue reproducido y el tema oscuro se revisó aparte.
- Cuenta: estructura por tarjetas, nombre y apellidos editables sobre el dato existente, biografía, número interno, usuario, cumpleaños y acceso a canal. El cumpleaños es un dato privado, no se expone a terceros sin implementar una política de visibilidad distinta. La fecha puede guardarse o quitarse.
- El número asignado por Nexus es interno e inmutable con las reglas actuales, no un teléfono SMS. La pantalla lo explica sin prometer un cambio que no existe. Se conserva el enlace /@usuario y la compatibilidad /u/usuario. Canal personal lleva al recorrido real de creación de canales; publicar una asociación de canal en el perfil exige un modelo propio. No se habilitan bots de terceros ni autoenvío por figurar en una referencia.
- Perfil: hoja de foto sobre la vista real, cámara/galería mediante controles del navegador y elección de emoji. La selección no se envía hasta confirmar. El navegador no puede enumerar los álbumes personales automáticamente; el vídeo de perfil no se simula. Vista expandida y compacta con transiciones, acciones y datos propios.
- Ajustes de chats: muestra conversación de ejemplo sin datos personales, tarjetas de tema, fondo con tres columnas, colores y degradados, densidad, esquinas, temas y selección de galería real. El movimiento respeta la preferencia de accesibilidad y ahorro.
- Ajustes y ayuda: se mantiene la estructura de secciones, se eliminan duplicados visuales y se adapta la pregunta del soporte a Nexus Assistant con confirmación. Las herramientas gratuitas se muestran como funciones reales, sin pago, monedas, comisiones ni funcionalidades ficticias.
- Chats/contactos: se ajustan estados vacíos, archivo, búsqueda/lista, menú y ordenación a los recorridos de referencia.
- Conversación directa: encabezado compacto con cápsulas, fondo de chat, separador de fecha, estado vacío y sticker original de saludo, menú de cinco acciones y botón de desbloqueo. El diseño de escritorio permanece diferenciado.
- Perfil de contactos: vista compacta y foto expandible real, QR del enlace del perfil, cuatro acciones, menú contextual y ajustes de notificación específicos del chat. Las preferencias que dependen del navegador se aplican a los avisos locales y no simulan notificaciones cuando la web está cerrada.
- Adjuntos: una sola hoja móvil con Galería, Archivo, Ubicación, Artículo y Contacto; selección explícita de archivos y personas, previsualización y confirmación, geolocalización con permiso. Las acciones anteriores necesarias se mantienen en el menú adicional, no en una segunda hoja. El artículo se envía como texto enriquecido compatible con Nexus.
- Expresiones: pestañas inferiores Emojis, GIF y Stickers, búsqueda, categorías, archivado y gestión del pack real, reacción rápida al doble toque y emojis grandes opcionales. No se importan stickers, GIF, mensajes o avatares privados de las referencias. No hay compras obligatorias ni catálogos inventados.

## Fuentes y alcance

- Referencias visuales: capturas proporcionadas por el propietario.
- [Telegram: perfiles y cumpleaños](https://telegram.org/blog/my-profile-and-15-more/es)
- [API de enlaces de usuario](https://core.telegram.org/api/links)
- [Preguntas frecuentes de Telegram](https://telegram.org/faq/es)
- [Telegram: reacciones y códigos QR](https://telegram.org/blog/reactions-spoilers-translations)
- [Permisos de geolocalización web](https://developer.mozilla.org/es/docs/Web/API/Geolocation_API)
- [Selección de contactos con permiso](https://developer.mozilla.org/en-US/docs/Web/API/Contact_Picker_API)
- [Selección local de archivos en web](https://developer.mozilla.org/es/docs/Web/HTML/Reference/Elements/input/file)

Se conservan las API, autenticación, dashboard, reglas, claves de configuración y datos existentes. Las pruebas en Chromium usan datos de laboratorio; el emulador de Firestore verifica el dato privado. No sustituyen pruebas físicas de cámara, linterna, iOS/Android ni prometen identidad con una aplicación nativa.
