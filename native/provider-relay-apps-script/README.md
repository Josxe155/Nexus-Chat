# Nexus Chat · relé privado de proveedores (gratuito)

**Proyecto independiente** de Apps Script, no sustituye el emisor FCM ni modifica Firebase Hosting, Firestore, Storage, reglas ni el código de la web principal. El script no llama a `ScriptApp.getOAuthToken()` y no solicita acceso a la cuenta de Google propietaria ni a sus datos. Su único permiso es realizar solicitudes HTTPS externas. **No está implementado ni conectado a producción por subir estos archivos.**

## Qué permite

- `assistant`: Groq `openai/gpt-oss-20b`, respaldo exclusivamente `openrouter/free`; sin modelos de pago, sin búsquedas ni herramientas. La opción de OpenRouter deniega recogida de datos y solicita ZDR; puede no encontrar un proveedor compatible y entonces falla sin usar rutas de pago.
- `transcribe`: Groq `whisper-large-v3-turbo`, máximo 3 MiB de audio por petición (archivo válido WAV, MP3, M4A/MP4, OGG, WebM, FLAC); no URLs ni nombre de archivo suministrado. No intenta transcribir automáticamente conversaciones.
- `image`: Pollinations **Free Classic**, modelo servido por el operador, 768×768 máximo, no cuenta, clave ni pago; máximo 2 MiB de respuesta. No usa el API de pago ni los créditos personales. Si la opción gratuita deja de funcionar, no se intenta otra de pago.
- `geminiReport`: solo propietario adulto autorizado, cotejado con `dashboardSecurity/owner` y `dashboardAdmins/{uid}` mediante su propio Firebase ID token. Exclusivamente métricas numéricas generales de una lista cerrada; se suprimen los conteos menores a 10 y los otros se redondean hacia abajo a múltiplos de 10. No envía mensajes, nombres, correos, IDs, archivos, consultas libres, secretos, registros privados ni llamadas a herramientas a Gemini. Los conteos proporcionados no se verifican ni se presentan como exactos.

GIPHY y KLIPY deben permanecer en el cliente según sus requisitos del proveedor; Metered TURN debe usar solo una clave de credencial de uso limitado del cliente, nunca una clave administrativa. Ninguno de esos secretos se configura aquí.

## Instalación y configuración

1. Crear un proyecto Apps Script **nuevo** bajo la cuenta personal correcta que gestiona Nexus Chat. No usar la cuenta Cultura Viva ni editar el proyecto FCM existente.
2. En el editor, copiar `Code.gs` y activar la visualización de manifiesto para copiar `appsscript.json`. Ejecutar únicamente pruebas locales antes de implementar.
3. En **Configuración del proyecto → Propiedades de la secuencia de comandos**, crear las propiedades siguientes **manualmente, en la sesión del propietario**. No se deben copiar claves reales al repositorio, aplicaciones, chat ni registros.

| Propiedad | Valor o condición |
| --- | --- |
| FIREBASE_WEB_API_KEY | Clave pública Firebase del proyecto nexus-chat-56d9d, habilitada para la API Identity Toolkit. |
| GROQ_API_KEY | Clave privada del proyecto Groq gratuito. |
| GROQ_FREE_CONFIRMED | `true` solo tras comprobar que la cuenta/proyecto no están en un plan de pago ni asociados a facturación. |
| OPENROUTER_API_KEY | Clave privada de inferencia, no administrativa. |
| OPENROUTER_FREE_CONFIRMED | `true` solo tras confirmar ausencia de compras automáticas y uso exclusivo del modelo gratuito. |
| POLLINATIONS_FREE_ENABLED | `true` únicamente tras verificar que el API Classic gratuito documentado sigue operando. No se necesita clave de Pollinations. |
| GEMINI_API_KEY | Clave privada Gemini, restringida a la API correspondiente. |
| GEMINI_FREE_CONFIRMED | `true` solo tras verificar que el proyecto tiene acceso gratuito sin facturación y uso compatible con sus términos. |
| GEMINI_ADULT_OWNER_CONFIRMED | `true` solo tras comprobar que el propietario que accede al informe es adulto y su uso está permitido en su región. |
| GEMINI_OWNER_UID | UID Firebase real del propietario autorizado al dashboard. No es contraseña. Si no coincide con los documentos de autorización vigentes, no se concede acceso. |

Las opciones no confirmadas permanecen bloqueadas. Desactivar las propiedades de confirmación cuando cambien las condiciones de la cuenta o del proveedor. Nunca activar planes pagos, suscripciones, recarga automática, tarjetas ni compra de créditos. No usar claves de proyectos asociados a facturación. La comprobación de plan/billing es una condición que el propietario debe verificar en los paneles: el relé no tiene permisos ni realiza consultas administrativas de facturación.

4. Ejecutar `node native/provider-relay-apps-script/test.cjs` en el repositorio. Las pruebas usan datos ficticios y no se conectan a Google ni proveedores.
5. **Solo después de la prueba y autorización del propietario**, publicar el script como aplicación web: ejecutar como el propietario, acceso «Cualquier persona». Esa accesibilidad permite enviar el ID token de Firebase sin depender de una sesión Google del sitio; no autoriza usar el servicio, que autentica cada operación y limita el consumo. El URL `/exec` no es una credencial. No habilitar otros permisos ni compartir el proyecto editable. No implementar el script FCM.
6. Validar primero con usuario de prueba verificado y datos sintéticos: token inválido, token expirado, UID/proyecto incorrectos, usuario no autorizado y cada servicio gratuito. Verificar los límites y revisar el estado de facturación antes de habilitar más usuarios.
7. Para detener el relé, quitar las propiedades de confirmación y retirar su implementación web. La app principal y FCM no dependen de este proyecto.

## Contrato del cliente

`POST` a la URL HTTPS /exec con `Content-Type: text/plain; charset=UTF-8` o `application/json`, cuerpo JSON:

```json
{"op":"assistant","idToken":"<TOKEN FIREBASE FRESCO>","payload":{"messages":[{"role":"user","content":"Hola"}],"maxTokens":1000,"requireComplete":false}}
```

No enviar el token en la URL, headers de redirección, cookies ni logs. El token se obtiene de Firebase Authentication y no de Google OAuth, Web Push o Meta. El servidor comprueba primero audiencia, emisor, tiempos, proveedor y formato, y exige validación real por Identity Toolkit `accounts:lookup` para ese proyecto y cuenta, incluido UID, email verificado, estado, proveedor y revocación. Los invitados y cuentas no verificadas no pueden consumir las cuotas. Los datos de identidad y credenciales nunca se envían a modelos.

Otros payloads:
- `transcribe`: `{"audioBase64":"<BASE64>","mimeType":"audio/webm","language":"es"}`, idioma ISO de 2 letras u omitido. Base64 estándar, no prefijo data URI.
- `image`: `{"prompt":"Un bosque al amanecer"}`, máximo 600 caracteres y el URL codificado ≤2000.
- `geminiReport`: `{"metrics":{"registeredUsers":120,"messages":540}}`. Campos admitidos: registeredUsers, activeUsers, conversations, messages, groups, channels, statuses, reports. Sin texto adicional ni herramientas.

Respuesta `{"ok":true,"data":{"text":"..."}}` para texto o `{"ok":true,"data":{"mimeType":"image/png","base64":"..."}}` para imagen. Fallos: `{"ok":false,"code":"QUOTA","message":"..."}`; otros códigos son BAD_REQUEST, AUTH_REQUIRED, FORBIDDEN, UNAVAILABLE, PROVIDER. ContentService devuelve JSON por redirección; no asumir que HTTP 200 significa éxito. Para nativo, usar transporte HTTPS fijado al URL del script, seguir únicamente la redirección HTTPS de respuesta a script.googleusercontent.com como GET sin repetir token/body, validar tipo y límites de contenido. El POST inicial no debe reenviarse automáticamente a un origen distinto. En un navegador, verificar el flujo real de CORS sin exponer tokens a terceros o usar otro proxy. No activar JSONP.

## Protección y cuotas

- Los mensajes, audio y prompts se transmiten únicamente por acción explícita del usuario; no loguear ni anexar historial privado automáticamente. Son servicios externos y sus condiciones de tratamiento de datos aplican. Evitar datos personales/confidenciales. Gemini gratuito recibe solo agregados no identificables.
- Autenticación validada por Identity Toolkit; no basta decodificar un JWT. Llamadas a URLs fijas, no redirecciones del proveedor, sin URLs de entrada, sin operaciones arbitrarias ni comandos. JSON y tamaños validados explícitamente.
- Cuota persistente y bloqueada por ScriptLock antes de llamadas: global auth hasta 600/día y 30/min; operaciones y cada proveedor tienen límites de día/minuto por usuario y global. OpenRouter máximo 40 intentos diarios del proyecto. Image máximo 12/día y una por minuto, además enfriamiento 45 segundos. Intentos fallidos consumen cuota; no reintentar automáticamente tras errores de cuota. Se conservan solo conteos y hashes de UID diarios; se limpian al cambio de día, sin texto, archivos, tokens, correos ni respuestas. Fallos de bloqueo/estado cierran el acceso.
- El script tiene su propia configuración y contadores, pero la cuota UrlFetch de la cuenta Google se comparte con otros proyectos, incluido FCM. Los límites elegidos están muy por debajo del límite gratuito de 20 000 llamadas diarias; no constituyen garantía de disponibilidad. El endpoint público todavía puede ser objetivo de abuso de cuota de ejecución, por lo que deben monitorizarse los contadores y deshabilitarlo si hay actividad anómala.
- No se pueden prometer proveedores ni cuotas gratuitas permanentes. No usa métodos de pago ni genera llaves de proveedores. El usuario controla las cuentas; si se divulgan claves privadas anteriores, rotarlas en sus paneles y reemplazar únicamente las propiedades del script.

## Referencias oficiales

- Firebase ID tokens: https://firebase.google.com/docs/auth/admin/verify-id-tokens y https://firebase.google.com/docs/reference/rest/auth
- Apps Script web apps/content/quotas: https://developers.google.com/apps-script/guides/web ; https://developers.google.com/apps-script/guides/content ; https://developers.google.com/apps-script/guides/services/quotas
- Groq seguridad y audio: https://console.groq.com/docs/production-readiness/security-onboarding ; https://console.groq.com/docs/speech-to-text
- OpenRouter modelo/limitación: https://openrouter.ai/collections/free-models/ ; https://openrouter.ai/docs/faq
- Pollinations Free Classic: https://gen.pollinations.ai/docs/tag/quick-start
- Gemini: https://ai.google.dev/gemini-api/terms ; https://ai.google.dev/gemini-api/docs/api-key
