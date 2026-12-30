# Nexus Messenger 26.123

La lupa de Ajustes permite buscar por palabras en cualquier orden. Por ejemplo, «pantalla fondo» abre un resultado para Fondo del chat. Los controles que comparten una pantalla, como las confirmaciones de lectura, llevan a su sección. Los accesos de búsqueda no modifican las preferencias.

## Comprobaciones en teléfonos

| Recorrido | Resultado esperado |
| --- | --- |
| Ajustes → lupa → «color burbujas» | Abre el selector de color. Al volver conserva la consulta. |
| Ajustes → lupa → «bloqueados» | Permite abrir Contactos bloqueados. |
| Ajustes → Privacidad | La tarjeta de revisión usa el tema del dispositivo o el elegido en Nexus. |
| Perfil | El lápiz distingue los campos editables. El candado señala la espera para cambiar el nombre de usuario. |
| Ajustes → Apariencia → Estilo predeterminado del chat | El estilo seleccionado tiene un borde y una marca. Atrás desde la vista previa vuelve al selector. |
| Ajustes → desplazarse → abrir una sección → volver | La lista conserva su posición si su contenido sigue disponible. |

Las rutas de búsqueda se definen en `src/features/phoneSettingsSearch.ts`. Las pruebas de coincidencias se ejecutan con `node --import tsx --test scripts/phone-settings.test.ts`.
