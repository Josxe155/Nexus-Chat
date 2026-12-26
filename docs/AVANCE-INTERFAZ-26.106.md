# Avance por plataforma de Nexus Chat

Esta evaluación es una estimación de fidelidad visual y funcional al alcance acordado, no una medición de la cantidad de funciones existentes en Telegram. Diez criterios de igual peso: 0 = pendiente, 5 = parcial, 10 = satisfecho en las rutas comprobadas. Un valor de 100 no significa que toda función de Telegram exista en Nexus, ni que cada teléfono real esté certificado.

| Criterio | Celulares 26.105 | Computadoras 26.105 | Cambios de 26.106 |
|---|---:|---:|---|
| Navegación y menús principales | 10 | 5 | Barra única de carpetas en escritorio, administración directa y acceso conservado a las funciones. |
| Lista de chats, búsqueda y paleta | 5 | 5 | Contactos sugeridos únicamente sin conversaciones activas; colores de escritorio coherentes con paleta. |
| Contactos e invitaciones | 10 | 5 | Orden por actividad o nombre, llamadas recientes e invitación desde escritorio. |
| Ajustes y búsqueda | 10 | 5 | Categorías agrupadas, búsqueda, menú de sesión y acceso QR de escritorio. |
| Perfil y QR | 5 | 5 | QR sin iniciar cámara automáticamente desde ajustes de escritorio. |
| Conversaciones y editor | 5 | 5 | Se conserva el transporte y las preferencias propias del chat. |
| Grupos, canales, historias y guardados | 5 | 5 | Se conservan; catálogo completo y otras capacidades externas pendientes. |
| Llamadas y funciones propias | 5 | 5 | No se promete cifrado ni capacidad sin comprobación. |
| Adaptación a tamaños y teclado | 10 | 10 | Incluye una ventana de escritorio corta de 1024×500. |
| Animaciones y accesibilidad | 5 | 5 | Pruebas de preferencia de movimiento reducido y foco de carpetas. |
| **Estimación inicial** | **70%** | **55%** | Los porcentajes se actualizan según los resultados verificados, no automáticamente por cada cambio. |

Referencias oficiales: [Telegram Android](https://telegram.org/blog/crafting-android-design-and-more), [Telegram Desktop](https://desktop.telegram.org/), [carpetas en escritorio](https://telegram.org/blog/folders), [FAQ](https://telegram.org/faq/es/). No se importan datos personales, activos de otra aplicación ni código de sus clientes.

Las pruebas nuevas (`test-ui/platform-parity.cjs`) ejercitan móvil con y sin chats activos, paletas, carpetas, contactos, búsqueda de ajustes, menú, QR y conversaciones de escritorio. Usan datos ficticios y sin llamadas, pagos, mensajes reales, cambios de contraseña ni permiso de cámara. La suite anterior sigue siendo obligatoria.
