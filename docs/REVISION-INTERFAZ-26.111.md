# Grupos y revisión de interfaz 26.111

Referencias oficiales: [autodestrucción de mensajes](https://telegram.org/blog/autodelete-inv2/), [FAQ sobre autoeliminación](https://telegram.org/faq#q-can-messages-delete-automatically) y [creador de foto de perfil](https://telegram.org/blog/profile-pics-emoji-translations).

- En Nuevo grupo, la duración se elige mediante un menú de accesos rápidos para desactivar, un día, una semana, un mes y tiempo personalizado. El selector contiene los 366 valores válidos (desactivado y 1–365 días); cancelar no modifica el borrador. Se mantiene la validación y el guardado existentes.
- La foto de grupo permite elegir una imagen local o un emoji del catálogo existente. El emoji se convierte a PNG de 512×512 en el navegador, con fuente local y degradado; no necesita una API adicional. El archivo se guarda únicamente cuando el usuario crea el grupo. Se puede quitar la selección. No se ofrecen vídeos de perfil si el transporte no los admite.
- Se corrige el hallazgo de la auditoría anterior: los controles de una llamada grupal minimizada ya no aparecen ni reciben foco fuera del viewport. Los elementos de audio y vídeo permanecen montados y el botón flotante se conserva.
- Se conservan el panel, credenciales, APIs, autenticación, configuración, reglas de Firebase y funciones usadas. Las opciones que requieren infraestructura de terceros no se presentan como disponibles.

## Estimación de fidelidad del alcance comprobado

Misma escala y diez criterios de [26.106](AVANCE-INTERFAZ-26.106.md), aplicada a tres tipos de pantallas. No es una certificación de Telegram ni una garantía de compatibilidad con todo dispositivo físico.

| Criterio | Celulares | Computadoras | Tabletas |
| --- | ---: | ---: | ---: |
| Navegación y menús principales | 10 | 10 | 10 |
| Lista de chats, búsqueda y paleta | 10 | 10 | 10 |
| Contactos e invitaciones | 10 | 10 | 10 |
| Ajustes y búsqueda | 10 | 10 | 10 |
| Perfil y QR | 10 | 10 | 10 |
| Conversaciones y editor | 10 | 10 | 10 |
| Grupos, canales, historias y guardados | 5 | 5 | 5 |
| Llamadas y funciones propias | 5 | 5 | 5 |
| Adaptación a tamaños y teclado | 10 | 10 | 10 |
| Animaciones y accesibilidad | 10 | 10 | 10 |
| **Estimación** | **90%** | **90%** | **90%** |

No se asigna el 100%: quedan funcionalidades específicas de Telegram que dependen de su catálogo, infraestructura, formatos y servicios; el transporte de Nexus admite seis participantes, no 200. No se anuncian equivalencias falsas, ni se autoriza facturación. Las pruebas ejecutan interfaces con datos ficticios en Chromium, no conversaciones, permisos, llamadas ni sincronizaciones reales de cada dispositivo.
