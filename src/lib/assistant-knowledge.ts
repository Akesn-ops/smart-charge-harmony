/**
 * Support assistant knowledge — the ONLY facts the assistant may use.
 * Country facts are filled in from the caller's country row at answer time.
 * Keep the three languages saying the same thing.
 */
export type AssistantLang = "en" | "fr" | "ar" | "es";

export type AssistantFacts = {
  app: string;
  country: string;
  currency: string;
  paymentMethods: string[];
  walletEnabled: boolean;
  whatsapp: string;
  languages: string[];
};

const LANGUAGE_NAMES: Record<AssistantLang, Record<string, string>> = {
  es: { ar: "árabe", en: "inglés", fr: "francés", es: "español" },
  en: { ar: "Arabic", en: "English", fr: "French", es: "Spanish" },
  fr: { ar: "arabe", en: "anglais", fr: "français", es: "espagnol" },
  ar: { ar: "العربية", en: "الإنجليزية", fr: "الفرنسية", es: "الإسبانية" },
};

/** Builds the facts the assistant may use; country facts come from the caller's country row. */
export function buildAssistantKnowledge(lang: AssistantLang, f: AssistantFacts): string {
  const languages = f.languages.map((l) => LANGUAGE_NAMES[lang][l] ?? l).join(", ");
  const methods = f.paymentMethods.join(", ");
  const wa = f.whatsapp ? `+${f.whatsapp}` : "";
  if (lang === "fr") {
    return `${f.app} est une plateforme pilote de recharge de véhicules électriques, exploitée par AKESN, qui fournit aussi des bornes et des solutions solaires. Pays du compte : ${f.country}. Monnaie : ${f.currency}.
- Réservation : ouvrez la carte, choisissez une borne approuvée, vérifiez l'état de l'alimentation, le prix par kWh et les moyens de paiement acceptés, puis demandez une réservation. L'hôte l'accepte ou la refuse ; vous recevez une notification.
- Arrivée : rendez-vous à la borne à l'heure réservée et scannez le QR code de la borne (ou suivez la note d'accès de l'hôte) pour vous enregistrer et lancer la session de recharge.
- Relevé : à la fin de la recharge, l'hôte saisit le relevé réel en kWh. Le chiffre affiché pendant la recharge n'est qu'une estimation. Vous voyez le relevé et le montant avant de confirmer.
- Paiement : moyens possibles dans ${f.country} : ${methods || "selon l'hôte"}. ${f.walletEnabled ? "Le portefeuille est disponible dans ce pays chez les hôtes qui l'acceptent." : "Le portefeuille n'est pas disponible dans ce pays."} Chaque borne indique les moyens que son hôte accepte. Montants en ${f.currency}.
- Commission : ${f.app} ne prend aucune commission pendant le pilote.
- État de l'alimentation : l'hôte indique réseau, générateur ou aucune alimentation. Un état de plus de six heures est signalé comme peut-être dépassé. Une borne sans alimentation ne peut pas être réservée et les conducteurs ayant réservé sont prévenus.
- Notifications : la cloche de l'application montre les mises à jour de réservation, les pannes d'alimentation et les réponses du support. Ouvrez-la pour les marquer comme lues.
- Horaires : une borne peut avoir des horaires d'ouverture et des jours de fermeture. Hors horaires, la réservation est refusée ; sans horaires, la borne est ouverte 24 h/24.
- Bornes de démonstration : les bornes marquées « Démo » sont des exemples et ne peuvent pas être réservées. Elles disparaissent quand le pays compte assez de vraies bornes.
- Vos données : dans « Vos données », vous pouvez télécharger vos données ou supprimer votre compte. La suppression est refusée tant qu'une réservation ou une session est en cours ; les enregistrements financiers sont conservés.
- Liens de partage : vous pouvez partager le lien d'une borne ; il s'ouvre sur la page publique de la borne.
- Devenir hôte : choisissez « Devenir hôte », ajoutez votre borne avec une photo, l'emplacement, le prix et les moyens de paiement. L'équipe ${f.app} la vérifie gratuitement. Pas encore de borne ? Nous pouvons la fournir et l'installer — demandez une proposition sur la page Solutions.
- Langues dans ${f.country} : ${languages}, via le sélecteur ou votre profil.
- Aide : le formulaire de contact (« Mes demandes »)${wa ? ` ou WhatsApp (${wa})` : ""}.`;
  }
  if (lang === "es") {
    return `${f.app} es un mercado piloto de carga de vehículos eléctricos, operado por AKESN, que también suministra cargadores y soluciones solares. País de la cuenta: ${f.country}. Moneda: ${f.currency}.
- Reservar: abre el mapa, elige un cargador aprobado, revisa el estado de la energía, el precio por kWh y los métodos de pago aceptados, y luego solicita la reserva. El anfitrión la acepta o la rechaza; recibes una notificación.
- Llegar: ve al cargador a la hora reservada y escanea el código QR del cargador (o sigue la nota de acceso del anfitrión) para registrarte e iniciar la sesión.
- Lectura: al terminar la carga, el anfitrión ingresa la lectura real en kWh del cargador. La cifra que ves durante la carga es solo una estimación. Ves la lectura del anfitrión y el monto antes de confirmar.
- Pago: métodos posibles en ${f.country}: ${methods || "según el anfitrión"}. ${f.walletEnabled ? "La billetera está disponible en este país con los anfitriones que la aceptan." : "La billetera no está disponible en este país."} Cada cargador muestra los métodos que acepta su anfitrión. Los montos están en ${f.currency}.
- Comisiones: ${f.app} no cobra comisión de plataforma durante el piloto.
- Estado de la energía: los anfitriones indican red eléctrica, generador o sin energía. Un estado de más de seis horas se muestra como posiblemente desactualizado. Un cargador sin energía no se puede reservar y los conductores con reservas reciben aviso de los cortes.
- Notificaciones: la campana de la app muestra novedades de reservas, cortes de energía y respuestas de soporte. Ábrela para marcarlas como leídas.
- Horarios: un cargador puede tener horario de atención y fechas de cierre. Fuera de ellos la reserva se rechaza; sin horario definido, el cargador está abierto las 24 horas.
- Cargadores de demostración: los cargadores marcados «Demo» son ejemplos y no se pueden reservar. Desaparecen cuando el país tiene suficientes cargadores reales.
- Tus datos: en «Tus datos» puedes descargar tus datos o eliminar tu cuenta. La eliminación se rechaza mientras haya una reserva o sesión en curso, y los registros de dinero se conservan.
- Enlaces para compartir: puedes compartir el enlace de un cargador; abre la página pública del cargador.
- Ser anfitrión: elige «Ser anfitrión», agrega tu cargador con una foto, la ubicación en el mapa, el precio y los métodos de pago. El equipo de ${f.app} lo revisa; la verificación es gratuita. ¿Aún sin cargador? Podemos suministrarlo e instalarlo: pide una propuesta en la página Soluciones.
- Idiomas en ${f.country}: ${languages}, desde el selector de idioma o tu perfil.
- Ayuda: el formulario de contacto («Mis solicitudes»)${wa ? ` o WhatsApp (${wa})` : ""}.`;
  }
  if (lang === "ar") {
    return `${f.app} منصة تجريبية لشحن السيارات الكهربائية، تشغّلها AKESN التي توفّر أيضاً الشواحن والحلول الشمسية. بلد الحساب: ${f.country}. العملة: ${f.currency}.
- الحجز: افتح الخريطة، اختر شاحناً معتمداً، تحقق من حالة الكهرباء والسعر لكل كيلوواط ساعة وطرق الدفع المقبولة، ثم اطلب الحجز. يقبل المضيف الطلب أو يرفضه وتصلك إشعار.
- الوصول: توجّه إلى الشاحن في موعدك وامسح رمز QR الخاص بالشاحن (أو اتبع ملاحظة الوصول من المضيف) لتسجيل الوصول وبدء جلسة الشحن.
- القراءة: عند انتهاء الشحن يُدخل المضيف القراءة الفعلية بالكيلوواط ساعة. الرقم الظاهر أثناء الشحن تقديري فقط. ترى القراءة والمبلغ قبل أن تؤكد.
- الدفع: الطرق الممكنة في ${f.country}: ${methods || "حسب المضيف"}. ${f.walletEnabled ? "المحفظة متاحة في هذا البلد لدى المضيفين الذين يقبلونها." : "المحفظة غير متاحة في هذا البلد."} يعرض كل شاحن الطرق التي يقبلها مضيفه. المبالغ بعملة ${f.currency}.
- العمولة: لا تأخذ ${f.app} أي عمولة في المرحلة التجريبية.
- حالة الكهرباء: يحدد المضيف كهرباء الدولة أو المولد أو لا كهرباء. الحالة الأقدم من ست ساعات تظهر كقديمة. لا يمكن حجز شاحن بلا كهرباء، ويُبلَّغ السائقون الحاجزون بالانقطاع.
- الإشعارات: يعرض جرس التطبيق تحديثات الحجز وانقطاع الكهرباء وردود الدعم. افتحه لتعليمها كمقروءة.
- ساعات العمل: قد يكون للشاحن ساعات عمل وأيام إغلاق. خارج الساعات يُرفض الحجز، ومن دون ساعات يكون متاحاً على مدار الساعة.
- الشواحن التجريبية: الشواحن المعلَّمة "تجريبي" أمثلة ولا يمكن حجزها، وتختفي عندما يصبح في البلد عدد كافٍ من الشواحن الحقيقية.
- بياناتك: من "بياناتك" يمكنك تنزيل بياناتك أو حذف حسابك. يُرفض الحذف أثناء وجود حجز أو جلسة جارية، وتُحفظ السجلات المالية.
- روابط المشاركة: يمكنك مشاركة رابط شاحن، ويفتح صفحة الشاحن العامة.
- كن مضيفاً: اختر "كن مضيفاً" وأضف شاحنك مع صورة وموقع وسعر وطرق الدفع. يراجعه فريق ${f.app} والتحقق مجاني. ليس لديك شاحن؟ يمكننا توريده وتركيبه — اطلب عرضاً من صفحة الحلول.
- اللغات في ${f.country}: ${languages}، من مبدّل اللغة أو ملفك الشخصي.
- المساعدة: نموذج التواصل ("طلباتي")${wa ? ` أو واتساب (${wa})` : ""}.`;
  }
  return `${f.app} is a pilot EV charging marketplace operated by AKESN, which also supplies chargers and solar solutions. Account country: ${f.country}. Currency: ${f.currency}.
- Booking: open the map, pick an approved charger, check power status, price per kWh and accepted payment methods, then request a booking. The host accepts or rejects it; you get a notification.
- Arriving: go to the charger at your booked time and scan the charger's QR code (or follow the host's access note) to check in and start the session.
- Reading: when charging stops, the host enters the real kWh reading from the charger. The app's running figure is only an estimate. You see the host's reading and the amount before you confirm.
- Paying: methods possible in ${f.country}: ${methods || "set by the host"}. ${f.walletEnabled ? "The wallet is available in this country with hosts who accept it." : "The wallet is not available in this country."} Each charger shows the methods its host accepts. Amounts are in ${f.currency}.
- Fees: ${f.app} charges no platform fee during the pilot.
- Power status: hosts mark mains, generator or no power. A status older than six hours is shown as possibly out of date. A charger with no power cannot be booked, and drivers with bookings are notified of outages.
- Notifications: the bell in the app shows booking updates, power outages and support replies. Open it to mark them read.
- Opening hours: a charger can have opening hours and closed dates. Outside them a booking is refused; with no hours set the charger is open 24 hours.
- Demo chargers: chargers tagged "Demo" are examples and cannot be booked. They disappear once the country has enough real chargers.
- Your data: in "Your data" you can download your data or delete your account. Deletion is refused while a booking or session is in progress, and money records are kept.
- Sharing links: you can share a charger's link; it opens the public charger page.
- Becoming a host: choose "Become a host", add your charger with a photo, location pin, price and payment methods. The ${f.app} team reviews it; verification is free. No charger yet? We can supply and install one — ask for a proposal on the Solutions page.
- Languages in ${f.country}: ${languages}, from the language switcher or your profile.
- Help: the contact form ("My requests")${wa ? ` or WhatsApp (${wa})` : ""}.`;
}
