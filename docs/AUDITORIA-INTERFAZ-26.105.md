# Auditoría de interfaz Nexus Chat 26.105

## Referencias oficiales

- [Rediseño de Telegram Android](https://telegram.org/blog/crafting-android-design-and-more): navegación inferior, búsqueda y coherencia de pantallas.
- [FAQ oficial de Telegram](https://telegram.org/faq): organización de chats, perfiles, QR, grupos, canales y llamadas.
- [Carpetas y archivado](https://telegram.org/blog/folders): separación de conversaciones y operaciones agrupadas.
- [Perfil y canales](https://telegram.org/blog/my-profile-and-15-more): separación entre perfil, contenido y ajustes.
- [Código fuente Android](https://github.com/DrKLO/Telegram): referencia de estructura; no se importa código de la aplicación.

La revisión conserva el nombre, los datos y los servicios propios de Nexus. No se presentan funciones Premium, pagos ni capacidades inexistentes como funcionales.

## Hallazgos de la línea base 26.104

- En Chromium (844×390), la lista de contactos continuaba dibujándose debajo de la navegación inferior y el contacto final quedaba tapado.
- En Chromium (320×568), la barra podía cubrir una fila de ajustes.
- En un viewport reducido (360×340), el código QR seguía mostrando la barra inferior, que ocultaba acciones de compartir y descargar.
- El botón Publicar estado sobresalía seis píxeles en el editor de texto de 320 px. Se reservó espacio para los modos y el botón.
- Mensajes destacados y Contenido multimedia mostraban títulos repetidos dentro de la navegación móvil.
- Los menús flotantes se ajustaban a `innerHeight`, no a `visualViewport`, lo que podía dejarlos debajo del teclado del móvil.

## Correcciones

Se reserva una región real para la navegación inferior; las listas se desplazan dentro de su pane, y el QR ocupa su propia pantalla. Los formularios y menús se ajustan al área visible del navegador y mantienen acciones accesibles mediante desplazamiento. No se bloquea el desbordamiento horizontal global para ocultar errores.

Se añadieron pruebas de cálculo de posición con viewport desplazado, pruebas de Chromium para la lista, rutas de ajustes, diálogos y llamadas simuladas. No se modifican las reglas de autenticación, el panel administrativo ni los datos reales. Las llamadas en la prueba son simuladas, sin transmisión ni conexión con contactos reales.

## Ejecución

```sh
npm ci
node --import tsx scripts/viewport-fit.test.ts
npm run lint
npm run build:hosting
```

El flujo de GitHub Actions sirve los datos ficticios y ejecuta `test-ui/check.cjs`, `test-ui/viewport-audit.cjs` `test-ui/dialog-audit.cjs`, `test-ui/stress-audit.cjs` y `test-ui/feature-audit.cjs` en Chromium. Los JSON y capturas resultantes registran los elementos fuera de los límites. Se prueban tamaños de teléfono pequeño, Android, iPhone, horizontal, tableta y escritorio, además de una altura reducida similar al teclado. El criterio no equivale a una prueba física de cada modelo ni a una revisión de todas las combinaciones de datos y permisos.
