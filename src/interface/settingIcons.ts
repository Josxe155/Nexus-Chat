import {
 Activity, AlarmClock, Archive, ArrowLeftRight, Bell, BellDot, BellRing, BookUser, CalendarClock,
 ChartPie, CircleUserRound, Clock, Contrast, Eye, Files, FolderOpen, Globe, HardDrive,
 History, Image, Info, KeyRound, LockKeyhole, Mail, MapPin, MessageCircle, MessageSquare,
 Monitor, Music2, Paintbrush, Phone, PhoneCall, Play, Radio, RefreshCcw, Shield,
 ShieldCheck, Smartphone, Smile, Timer, UserRound, UsersRound, Vibrate, Volume2, Wifi, WifiOff
} from 'lucide-react';

export const settingIcons:Record<string,typeof Info>={
 'Hora de últ. vez y En línea':Clock, 'Hora de última vez y En línea':Clock,
 'Foto del perfil':CircleUserRound, 'Info.':Info, 'Estado':Radio, 'Grupos':UsersRound,
 'Confirmaciones de lectura':Eye, 'Ubicación en tiempo real':MapPin, 'Contactos':BookUser,
 'Contactos bloqueados':Shield, 'Bloqueo de aplicación':LockKeyhole, 'Llamadas':Phone,
 'Avanzada':ShieldCheck, 'Proteger dirección IP en llamadas':Globe, 'Duración predeterminada':Timer,
 'Mantener los chats archivados':Archive, 'Transferir chats':ArrowLeftRight, 'Historial de chats':History,
 'Exportar chat':Files,'Archivar todos los chats':Archive,'Estilo predeterminado del chat':Paintbrush,
 'Icono de la aplicación':Smartphone, 'Estilo de la aplicación':Paintbrush,
 'Tema':Monitor,'Contraseña':KeyRound,'Dirección de correo electrónico':Mail,
 'Tonos de conversación':Volume2,'Tono de notificación':Music2,'Tono de llamada':PhoneCall,
 'Vibración':Vibrate,'Notificaciones en alta prioridad':BellRing,'Notificaciones de reacciones':Smile,
 'Mostrar notificaciones':Bell,'Notificaciones de llamadas':Phone,'Reproducir el tono de llamada':Play,
 'Contador del icono de la aplicación':BellDot,'Horarios de enfoque':CalendarClock,
 'Sonido de mensajes salientes':Volume2,'Mostrar vista previa':Eye,'Avisos en pantalla':Monitor,
 'Restablecer notificaciones':RefreshCcw,'Liberar espacio':FolderOpen,'Uso de datos':ChartPie,
 'Usar menos datos para llamadas':Phone,'Calidad de subida de archivos multimedia':Image,
 'Descargar con datos móviles':Smartphone,'Descargar con wifi':Wifi,'En itinerancia de datos':Globe,
 'Descarga automática general':HardDrive,'Aumenta el contraste':Contrast,'Animación':Activity,
 'Mensajes':MessageCircle,'Notificaciones de seguridad':ShieldCheck,'Nombre':UserRound,
 'Silenciar las llamadas de números desconocidos':Phone,'Silenciar notificaciones':WifiOff,
 'Tamaño de fuente':MessageSquare,'Silenciar hasta':AlarmClock
};
