# Mensajes guardados 26.107

Referencia: [Mensajes guardados](https://telegram.org/blog/new-saved-messages-and-9-more/es) y [organización y búsqueda](https://telegram.org/blog/albums-saved-messages).

El chat personal presenta un marcador en su cabecera y lista, un menú propio con cambio de fondo, acceso directo, vaciado y eliminación, y búsqueda accesible en móvil y escritorio. No ofrece bloquear/reportar al propio usuario. Los demás chats conservan sus opciones. El enlace `/?open=saved` no contiene UID ni identificador de conversación: solo abre el chat personal de la sesión activa mediante la operación existente de creación/restauración. Se elimina el parámetro tras el uso. El navegador puede dejar guardar este enlace como favorito o acceso de inicio; no se simula una instalación nativa ni se inicia una sesión automáticamente.

Pruebas: `scripts/saved-messages-shortcut.test.ts` comprueba que el enlace no incluya identificadores y que no consuma otras rutas. `test-ui/saved-messages-audit.cjs` prueba avatares, apertura por enlace, búsqueda, opciones y selector de fondo en cuatro tamaños de Chromium, con datos ficticios. Las acciones de eliminar o vaciar requieren confirmación y no se ejecutan en las pruebas.
