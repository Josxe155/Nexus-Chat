# Revisión visual Nexus Chat 26.116

Continuación de la [revisión 26.115](REVISION-VISUAL-26.115.md) tras observaciones del propietario. Se vuelven a contrastar especialmente la lista de chats y el perfil propio con las capturas originales: proporciones, espaciado, desplazamiento, estados vacíos/reales, modo claro y oscuro y teléfonos de anchuras distintas.

Las imágenes se consultan de forma privada, exclusivamente para reproducir la estructura visual. No se publican sus fotografías, nombres, mensajes, cuentas ni otros datos. Se conservan datos, autenticación, dashboard, reglas y APIs de Nexus. Las limitaciones de las funciones propias de un sistema operativo y las pruebas físicas siguen descritas en la revisión anterior.

La referencia de diseño documentada para el archivo y la lista de chats es [Telegram: archivo y diseño de Android](https://www.telegram.org/blog/6-years). La implementación mantiene las funciones de archivo de Nexus y su propia identidad, no los servicios de terceros.

## Ajustes realizados

- Lista de chats móvil: cabecera, menú, buscador, fila de archivados, bloque de contactos y densidad de filas revisados contra las medidas de referencia; vista de conversaciones activas con truncado de texto y hora estable, botones de acción proporcionados. Se conservan los colores personalizados y la barra común.
- Perfil propio: foto expandida con el indicador que corresponde a la foto realmente disponible, gradiente y controles oscuros, reducción del espacio improductivo en datos, segmentación de publicaciones visible y desplazamiento natural. Se corrige la disposición vertical de la tarjeta en tablet y se evita el encabezado duplicado. El gesto y la tecla Atrás permiten contraer la foto; el control también es accesible por teclado. No se inventan fotos anteriores.
- Los fallos de lectura del número o la fecha de nacimiento se comunican como información no disponible, sin confundirlos con ausencia del dato; la fecha sigue siendo privada.
- Selección de conversaciones móviles a partir de tres capturas adicionales: pulsación prolongada, indicador circular junto al avatar, contador y acciones de fijar, silenciar, eliminar y menú contextual. Los contactos que aún no tienen conversación visible ni archivada mantienen su bloque debajo de los chats activos. Al archivar, el aviso temporal permite restaurar los estados previos de las conversaciones seleccionadas; se comprueba el estado actual antes de restaurar y no se cambian los datos ajenos. La selección múltiple es limitada y el bloqueo solo se presenta para un contacto directo individual. Las acciones destructivas requieren confirmación.
- Las operaciones nuevas de archivo, restauración, pin, silencio y lectura se verifican en el emulador de Firestore con cuentas ficticias y las reglas existentes. La restauración no modifica los campos de otros participantes y rechaza cambios concurrentes incompatibles. Los mensajes recibidos después de la selección conservan su contador.
