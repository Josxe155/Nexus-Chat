# Nexus Messenger 26.121

La interfaz para teléfonos toma como referencia las [capturas oficiales de WhatsApp Messenger para Android](https://play.google.com/store/apps/details?id=com.whatsapp&hl=es). Nexus mantiene su propio nombre, iconografía, ilustración de bienvenida, colores configurables y acceso con las cuentas existentes. El diseño de escritorio queda para otra entrega.

## Recorridos para comprobar en el teléfono

| Pantalla | Comportamiento esperado |
| --- | --- |
| Acceso | La ilustración inicial deja sitio al formulario al elegir correo o invitado. La recuperación conserva el enlace de retorno. |
| Chats | La cabecera tiene accesos a cámara, búsqueda y menú. Los filtros se desplazan horizontalmente y el contador inferior distingue chats pendientes de mensajes pendientes. |
| Búsqueda | Al escribir «maria» aparece «María» antes de que concluya la búsqueda de mensajes. Los chats restringidos quedan fuera de los resultados ordinarios. |
| Cámara | Al abrirla desde Chats y cerrar sin capturar, se regresa a la bandeja. La captura requiere activar la cámara. |
| Conversación | Los mensajes breves comparten línea con su hora cuando hay espacio. El menú Más agrupa acciones de gestión y destaca la salida y la eliminación. |
| Adjuntos | La cuadrícula usa tres columnas en teléfonos estrechos y cuatro desde 380 píxeles. Sus opciones dependen del dispositivo y el chat. |
| Contactos | El menú muestra Ajustes de contactos, Invitar amigos, Actualizar y Ayuda. Se retiró el acceso desactivado a la agenda del sistema. |
| Novedades, Comunidades y Llamadas | Cada pestaña tiene su propio título y menú. Al cambiar desde Llamadas no se conservan las acciones de esa sección. |

## Pruebas de la bandeja

Ejecuta `node --import tsx --test scripts/phone-inbox.test.ts` para comprobar fechas, contadores y búsqueda. La prueba con `TZ=America/New_York` también cubre el cambio de hora de marzo de 2026. Los datos ficticios de revisión visual no forman parte de la aplicación.
