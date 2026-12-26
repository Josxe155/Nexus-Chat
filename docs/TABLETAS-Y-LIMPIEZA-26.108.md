# Tabletas y limpieza visual 26.108

Referencia oficial: [Evolución de Telegram](https://telegram.org/evolution/), sección de junio de 2021 sobre vistas divididas en tabletas, y [rediseño Android](https://telegram.org/blog/crafting-android-design-and-more).

- En tabletas táctiles horizontales con espacio suficiente, el usuario puede mantener la lista de chats junto a la conversación o elegir una pantalla. La preferencia permanece en ese dispositivo; los teléfonos y tabletas estrechas siguen en vista sencilla y las computadoras mantienen la navegación de escritorio.
- Ajustes de tabletas usa el mismo índice, buscador y QR que la vista móvil. El nuevo contacto conserva campos, sincronización, QR y validación sin hacer solicitudes reales en las pruebas.
- La fuente de escritorio se cambia a Open Sans local y con licencia OFL, conforme a la [confirmación del mantenedor de Telegram Desktop](https://github.com/telegramdesktop/tdesktop/issues/29132). Móvil y tableta siguen con Roboto.
- Se eliminó la fuente visual Outfit y su hoja de título anteriormente utilizada (ahora sustituida por Roboto). La licencia histórica se conserva. Se eliminaron dos reglas y 77 declaraciones CSS exactamente duplicadas; sus copias posteriores conservan selector, condición, propiedad, valor e importancia. Se retiró únicamente la rama de presentación de ajustes que ya no podía ejecutarse y se conservó el acceso a pantalla completa.
- `src/workspaceStyles.ts` establece un único orden de importación para producción y las pruebas: se evita mantener tres listas de estilos iguales.
- **No se modificaron credenciales, API, integraciones, lógica de mensajería, autenticación, reglas de Firebase ni el panel administrativo.** No se presume que las hojas antiguas completas sean prescindibles; permanecen estilos que aún sostienen funciones.

Pruebas: tabletas verticales/horizontales y cambio de paneles, teléfonos, escritorio, búsqueda en ajustes, nuevo contacto y posición de controles en Chromium con datos ficticios.
