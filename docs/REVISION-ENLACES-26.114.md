# Nexus Chat 26.114: enlaces de usuarios y revisión oficial

## Enlaces

El formato para copiar y compartir nombres de usuario públicos es `https://nexus-chat-nc.web.app/@nombredeusuario`. Los enlaces anteriores `/u/nombredeusuario` siguen resolviéndose y se normalizan a la nueva ruta después de iniciar sesión, sin perder parámetros ni fragmentos. Se usan el nombre real registrado y el origen de Nexus; no se crean subdominios de terceros ni enlaces hacia Telegram.

- Edición de cuenta: enlace copiable, compartir por la API nativa del navegador cuando está disponible y copiar como alternativa.
- Perfil propio: su acción de copiar usa el nuevo formato. El QR privado existente sigue funcionando.
- Perfil de contacto: enlace copiable en las vistas móvil y escritorio, sin datos privados adicionales.
- Acceso directo: se conserva la sesión requerida antes de consultar Firebase, el control de bloqueo, la verificación fresca del destinatario y la confirmación expresa de abrir una conversación. Un enlace a la cuenta propia permite abrir Mensajes guardados. No se envían mensajes automáticamente.
- Se conserva la longitud y el alfabeto existentes del índice (3–32 caracteres) y la política de cambios de nombre; no se modifica el registro de usuarios.

## Auditoría de funcionalidades

Comparación de comportamiento con las guías oficiales:

| Referencia | Situación en Nexus y trabajo pendiente |
|---|---|
| [Nombres de usuario y privacidad](https://telegram.org/faq/es) / [Deep links](https://core.telegram.org/api/links) | Identificador público, enlace compartible, autenticación y apertura de chat confirmada. No se implementan subdominios por usuario ni el protocolo nativo de Telegram. |
| [Carpetas y archivo](https://telegram.org/blog/folders) | Nexus dispone de carpetas, archivados, fijados y listas. Falta comprobar a fondo las reglas de retorno del archivo ante nuevos mensajes y compartir carpetas entre usuarios. |
| [Mensajes guardados](https://telegram.org/blog/new-saved-messages-and-9-more) | Chat personal existente. Etiquetas personalizadas y agrupación por origen deben comprobarse antes de anunciar paridad. |
| [Filtros de búsqueda](https://telegram.org/blog/collectible-gifts-and-more) | Buscadores y filtros existentes; aún no se certifica el recorrido universal por tipos y todos los mensajes históricos. |
| [Telegram Business](https://telegram.org/blog/telegram-business) | Catálogo gratuito y Nexus Assistant. Horarios, automatizaciones empresariales y API de bots independientes requieren implementación comprobable. |
| [Privacidad y seguridad](https://telegram.org/faq/es) | Se preservan los controles y permisos existentes; no se anuncia cifrado, bloqueo de capturas, sesiones remotas o funcionalidades exclusivas de apps nativas sin comprobar su soporte. |

Esta revisión no promete equivalencia con Telegram ni incorpora servicios de pago o funciones ficticias. Las pruebas Chromium utilizan datos sintéticos sin acceder a cuentas privadas ni contactar usuarios. Se incluyen teléfonos pequeños, teléfonos modernos, horizontal, tablets y escritorios. Las pruebas de navegador no sustituyen verificaciones físicas en Android o iOS.
