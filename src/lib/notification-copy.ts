export const notificationCopy = {
  en: {
    title: "Notifications", unread: "unread", empty: "No notifications yet", allRead: "Mark all read", more: "Load more", retry: "Retry", error: "Notifications unavailable", loading: "Loading…",
    power: "Your booked charger has no power. Check your booking.", booking: "A driver booked your charger.", booking_cancelled: "A driver cancelled their booking.", charger_approved: "Your charger was approved.", charger_rejected: "Your charger was rejected. Reason: {{reason}}", payment_ready: "The host entered the kWh reading. Your amount is ready to pay.", support_reply: "The support team replied to your request.", charger_pending: "A charger is waiting for approval.", support_new: "A new support request has arrived.", host_lead_new: "A new host lead is waiting for a call.", charge_failed: "A driver says charging did not work at your charger. Check it and update the power.", fallback: "You have a new notification.",
  },
  fr: {
    title: "Notifications", unread: "non lues", empty: "Aucune notification", allRead: "Tout marquer comme lu", more: "Afficher plus", retry: "Réessayer", error: "Notifications indisponibles", loading: "Chargement…",
    power: "Votre borne réservée n’a plus de courant. Consultez votre réservation.", booking: "Un conducteur a réservé votre borne.", booking_cancelled: "Un conducteur a annulé sa réservation.", charger_approved: "Votre borne a été approuvée.", charger_rejected: "Votre borne a été refusée. Motif : {{reason}}", payment_ready: "L’hôte a saisi le relevé en kWh. Le montant est prêt à être payé.", support_reply: "L’équipe d’assistance a répondu à votre demande.", charger_pending: "Une borne attend une approbation.", support_new: "Une nouvelle demande d’assistance est arrivée.", host_lead_new: "Un nouveau contact hôte attend un appel.", charge_failed: "Un conducteur indique que la recharge n’a pas fonctionné sur votre borne. Vérifiez-la et mettez à jour le courant.", fallback: "Vous avez une nouvelle notification.",
  },
  es: {
    title: "Notificaciones", unread: "sin leer", empty: "Aún no hay notificaciones", allRead: "Marcar todo como leído", more: "Cargar más", retry: "Reintentar", error: "Notificaciones no disponibles", loading: "Cargando…",
    power: "Tu cargador reservado no tiene energía. Revisa tu reserva.", booking: "Un conductor reservó tu cargador.", booking_cancelled: "Un conductor canceló su reserva.", charger_approved: "Tu cargador fue aprobado.", charger_rejected: "Tu cargador fue rechazado. Motivo: {{reason}}", payment_ready: "El anfitrión ingresó la lectura de kWh. Tu monto está listo para pagar.", support_reply: "El equipo de soporte respondió a tu solicitud.", charger_pending: "Un cargador está esperando aprobación.", support_new: "Llegó una nueva solicitud de soporte.", host_lead_new: "Una nueva solicitud de anfitrión espera una llamada.", charge_failed: "Un conductor dice que la carga no funcionó en tu cargador. Revísalo y actualiza la energía.", fallback: "Tienes una nueva notificación.",
  },
  ar: {
    title: "الإشعارات", unread: "غير مقروءة", empty: "لا توجد إشعارات بعد", allRead: "تحديد الكل كمقروء", more: "عرض المزيد", retry: "إعادة المحاولة", error: "تعذّر تحميل الإشعارات", loading: "جارٍ التحميل…",
    power: "انقطعت الكهرباء عن الشاحن الذي حجزته. راجع حجزك.", booking: "حجز سائق شاحنك.", booking_cancelled: "ألغى سائق حجزه.", charger_approved: "تمت الموافقة على شاحنك.", charger_rejected: "رُفض شاحنك. السبب: {{reason}}", payment_ready: "أدخل المضيف قراءة الطاقة بالكيلوواط ساعة. المبلغ جاهز للدفع.", support_reply: "ردّ فريق الدعم على طلبك.", charger_pending: "شاحن ينتظر الموافقة.", support_new: "وصل طلب دعم جديد.", host_lead_new: "عميل مضيف جديد بانتظار اتصال.", charge_failed: "أفاد سائق بأن الشحن لم ينجح على شاحنك. تحقّق منه وحدّث حالة الكهرباء.", fallback: "لديك إشعار جديد.",
  },
};

export function notificationsText(language: string) {
  return language.startsWith("ar") ? notificationCopy.ar : language.startsWith("fr") ? notificationCopy.fr : language.startsWith("es") ? notificationCopy.es : notificationCopy.en;
}

export function notificationMessage(language: string, key: string, parameters: unknown) {
  const copy = notificationsText(language);
  const name = key.replace(/^notifications\./, "");
  const template = name in copy ? copy[name as keyof typeof copy] : copy.fallback;
  const reason = parameters && typeof parameters === "object" && "reason" in parameters && typeof parameters.reason === "string" ? parameters.reason : "—";
  return template.replace("{{reason}}", reason || "—");
}

// Only internal, known destination paths may be opened from stored notifications.
export function notificationLink(link: string) {
  return /^\/(?:app\/reservations\/[a-f0-9-]+|app\/sessions\/[a-f0-9-]+\/pay|host\/chargers\/[a-f0-9-]+(?:\/edit)?|host\/reservations|admin\/chargers|admin\/support|admin\/leads|app\/support|host\/support)(?:\?notification=[a-f0-9-]+)?$/.test(link) ? link : null;
}