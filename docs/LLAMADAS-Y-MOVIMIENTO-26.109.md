# Llamadas y movimiento 26.109

Referencias oficiales: [llamadas grupales](https://telegram.org/blog/group-calls-made-easy/) y [animaciones de envío](https://telegram.org/blog/animated-backgrounds).

- Las llamadas grupales de audio muestran participantes reales, controles de audio, cámara, micrófono, mensajes cuando están disponibles y salida. El menú utiliza las acciones existentes; se conserva el audio y la modalidad de vídeo. La confirmación de salida no termina la reunión para otros participantes.
- Los mensajes propios recién enviados y los stickers tienen una animación breve; no se anima el historial inicial o paginado. Se respeta la preferencia de movimiento reducido del sistema y de la aplicación.
- La auditoría Chromium utiliza datos ficticios para comprobar cinco tamaños de pantalla, controles, menú, salida y movimiento reducido. No inicia llamadas entre usuarios ni accede a micrófonos/cámaras reales.
- Se conserva el límite de seis participantes del transporte existente; no se anuncia capacidad de 200 usuarios, cifrado extremo a extremo no comprobado, transcripción, ni opciones de servicios de pago. No se modifica la autenticación, el backend ni las credenciales.
