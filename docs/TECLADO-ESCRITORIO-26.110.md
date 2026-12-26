# Navegación de escritorio 26.110

Referencias: [código oficial de los atajos de Telegram Desktop](https://github.com/telegramdesktop/tdesktop/blob/dev/Telegram/SourceFiles/core/shortcuts.cpp) y [guía de atajos de su interfaz](https://translations.telegram.org/screenshots/19930/general/?mode=screenshots).

- En el buscador de conversaciones, las flechas arriba y abajo enfocan la lista en escritorio. Desde la lista, las flechas, Inicio y Fin recorren los resultados; Enter conserva la apertura ordinaria del chat. El indicador visual de foco se distingue del chat seleccionado, que también se anuncia mediante aria-current.
- Ctrl+F o Cmd+F dentro de una conversación enfoca la búsqueda interna. Ctrl+Shift+F sigue funcionando. Escape dentro de la búsqueda la cierra y devuelve el foco al botón de búsqueda. Se evita interceptar el atajo desde otros apartados y diálogos.
- Chromium comprueba navegación, selección, búsqueda y cierre a 1024×500, 1280×720 y 1536×864 con datos ficticios. La auditoría anterior de teléfonos, tabletas, diálogos y llamadas sigue en el flujo.
- No se cambian las API, autenticación, reglas de Firebase, credenciales ni panel. Esta mejora adapta el flujo de teclado a la web; no pretende replicar todos los atajos del cliente nativo.
