# Revisión de interfaz · Nexus Chat 26.120

## Alcance

Pruebas locales en Chromium con anchos de 320 a 1440 píxeles CSS. Se revisaron las páginas públicas y el acceso al panel de administración. Para las pantallas internas se montaron los componentes de la aplicación con perfiles ficticios, mensajes de prueba y las solicitudes externas bloqueadas. Los cambios conservan la navegación existente.

| Área | Problema observado | Cambio |
| --- | --- | --- |
| Permisos | En pantallas bajas había que desplazarse para descubrir cómo continuar sin conceder permisos. | La lista se desplaza entre la cabecera y los botones. Escape cierra el diálogo y el foco del teclado permanece dentro mientras esté abierto. |
| Menús | Al abrir el menú principal, el foco se quedaba en el botón de apertura. En horizontal, las últimas opciones quedaban fuera de vista. | Navegación por flechas, Inicio, Fin y Escape en el menú principal, contactos y adjuntos. Menor margen vertical en pantallas bajas. |
| Conversación | El tamaño animado desplazaba el menú de escritorio más allá del borde inferior. La cabecera tapaba la primera fila de adjuntos en horizontal. | Posición calculada con el tamaño final del menú y el área visible. Se reserva espacio para cabecera y compositor. |
| Redacción | El cuadro de texto crecía solo al insertar saltos de línea manuales. | En navegadores compatibles, el cuadro se amplía también al envolver palabras y permite desplazarse después de cuatro líneas. |
| Llamadas | Los accesos se salían del ancho disponible e incluían un teclado sin acción. | Distribución en columnas y retirada del acceso inactivo. |
| Contactos | El contador mostraba «1 contactos». El navegador podía impedir el cierre de la pestaña de retorno. | Singular corregido y regreso a la portada cuando la pestaña permanece abierta. |
| Ajustes y novedades | Textos junto al borde o bajo acciones flotantes. Marca de verificación mal dibujada en algunos interruptores. | Márgenes en listas, eventos, llamadas y canales. Marca dibujada con CSS. |
| Compilación | Dos módulos de salida de audio con la misma base de nombre confundían al empaquetador. | Nombre diferenciado para el selector de dispositivo. |

## Comprobaciones para futuras versiones

1. Con almacenamiento vacío, abrir la portada a 320 × 568 y 568 × 280. Comprobar que se ven ambas opciones y que la lista de permisos se puede desplazar. Cerrar con Escape.
2. Recorrer correo, registro, recuperación e invitado sin enviar formularios. Comprobar que la página no se desplaza horizontalmente.
3. Con datos de prueba, recorrer Chats, Novedades, Comunidades, Llamadas y Contactos. Abrir los menús con teclado, saltar al último elemento con Fin, volver con Inicio y cerrar con Escape.
4. En Ajustes, revisar Cuenta, Privacidad, Listas, Chats, Apariencia, Eventos, Notificaciones, Almacenamiento, Accesibilidad, Ayuda y Acerca de la web. Usar un nombre largo y comprobar el retorno a la pantalla anterior.
5. En una conversación de prueba a 667 × 320, abrir Adjuntar y verificar que la cabecera no tapa la primera fila. A 1024 × 600, abrir Opciones del chat, recorrer hasta la última acción y comprobar que el menú se desplaza dentro de la ventana.

## Límites

Quedan fuera de la prueba visual las operaciones reales con cuentas, conversaciones privadas, publicaciones, envío de archivos, hardware de audio y vídeo y las funciones administrativas tras iniciar sesión. Falta validar en Safari de iOS y en dispositivos Android físicos con teclado virtual.
