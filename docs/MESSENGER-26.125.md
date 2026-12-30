# Nexus Chat 26.125

Esta entrega reúne las correcciones móviles de la compilación 26.124 y los cambios de interfaz para teléfono y computadora. La versión pública anterior fue la 26.123. La cuenta, el historial y el proyecto Firebase siguen siendo los mismos.

## Qué probar

| Recorrido | Resultado |
| --- | --- |
| Acceso | En escritorio se presentan el producto y el formulario en dos columnas. El teléfono muestra una sola columna. Se conservan Google, correo, invitado y recuperación. |
| Inicio en computadora | Nuevo chat abre los contactos, Mis notas abre la conversación personal e Invitar permite copiar el enlace de Nexus. |
| Ajustes en computadora | El buscador filtra las secciones. Cuenta, Perfil y Privacidad se abren junto al índice. La edición de estilos conserva la vista previa. |
| Ajustes en el celular | La configuración se agrupa por temas. Se conservan la búsqueda y la posición al volver. |
| Contacto en el celular | Desde la ficha se puede abrir la personalización, restringir el chat y crear un grupo con un contacto guardado y disponible. |
| Grupo nuevo | Antes de crear el grupo, se puede decidir quién envía mensajes y si los miembros pueden editar información o añadir personas. |
| Stickers → Memes | Ocho expresiones originales se generan en el navegador y admiten búsqueda por palabras. El envío requiere conexión. |
| Almacenamiento del contacto | La confirmación elimina copias locales seleccionadas del historial cargado. No elimina mensajes, archivos del servidor ni fotos de la galería. Una copia podría no estar disponible para otra descarga. |

## Mantenimiento

Los componentes de inicio y del directorio de ajustes de escritorio están en `src/interface`. Los estilos comunes se cargan desde `system.css`. Las interfaces específicas de teléfono y escritorio siguen usando sus controladores de datos existentes.

Las pruebas de TypeScript se ejecutan con `node --import tsx --test --test-concurrency=2 scripts/*.test.ts`. Las pruebas de almacenamiento usan archivos ficticios. Los emuladores de Firebase y las comprobaciones con cuentas reales se ejecutan por separado.

## Límites

La traducción automática, la protección adicional de «Chat limitado» y los tonos por contacto siguen sin implementación en esta ficha. Se retiraron los controles inactivos. El ajuste para ocultar estados requiere una conexión con el servicio de preferencias. La interfaz pública de mensajería y los paneles administrativos se mantienen por separado.
