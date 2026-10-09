/**
 * Support assistant knowledge — the ONLY facts the assistant may use.
 * Ahmad: edit the three texts below freely. Keep them short and keep the
 * three languages saying the same thing.
 */
export const ASSISTANT_KNOWLEDGE = {
  en: `ChargeLink by AKESN is a pilot EV charging marketplace in Lebanon.
- Booking: open the map, pick an approved charger, check power status, price per kWh and accepted payment methods, then request a booking. The host accepts or rejects it; you get a notification.
- Arriving: go to the charger at your booked time and scan the charger's QR code (or follow the host's access note) to check in and start the session.
- Reading: when charging stops, the host enters the real kWh reading from the charger. The app's running figure is only an estimate. You see the host's reading and the amount before you confirm.
- Paying: you pay the host directly (cash, Whish, OMT or bank transfer — whatever that host accepts). The app does not take payment and there is no automatic wallet payment yet. The pilot charges no platform fee.
- Power status: hosts mark mains, generator or no power. A status older than six hours is shown as possibly out of date. A charger with no power cannot be booked, and drivers with bookings are notified of outages.
- Becoming a host: choose "Become a host", add your charger with a photo, location pin, price and payment methods. AKESN reviews it; verification is free. No charger yet? AKESN can supply and install one — ask for a proposal on the Solutions page.
- Languages: Arabic, French and English, from the language switcher or your profile.
- Help: the contact form ("My requests") or WhatsApp.`,
  fr: `ChargeLink par AKESN est une plateforme pilote de recharge de véhicules électriques au Liban.
- Réservation : ouvrez la carte, choisissez une borne approuvée, vérifiez l'état de l'alimentation, le prix par kWh et les moyens de paiement acceptés, puis demandez une réservation. L'hôte l'accepte ou la refuse ; vous recevez une notification.
- Arrivée : rendez-vous à la borne à l'heure réservée et scannez le QR code de la borne (ou suivez la note d'accès de l'hôte) pour vous enregistrer et lancer la session de recharge.
- Relevé : à la fin de la recharge, l'hôte saisit le relevé réel en kWh. Le chiffre affiché pendant la recharge n'est qu'une estimation. Vous voyez le relevé et le montant avant de confirmer.
- Paiement : vous payez l'hôte directement (espèces, Whish, OMT ou virement — selon ce qu'il accepte). L'application n'encaisse rien et il n'y a pas encore de paiement automatique par portefeuille. Le pilote ne prend aucune commission.
- État de l'alimentation : l'hôte indique réseau, générateur ou aucune alimentation. Un état de plus de six heures est signalé comme peut-être dépassé. Une borne sans alimentation ne peut pas être réservée et les conducteurs ayant réservé sont prévenus.
- Devenir hôte : choisissez « Devenir hôte », ajoutez votre borne avec une photo, l'emplacement, le prix et les moyens de paiement. AKESN la vérifie gratuitement. Pas encore de borne ? AKESN peut la fournir et l'installer — demandez une proposition sur la page Solutions.
- Langues : arabe, français et anglais, via le sélecteur de langue ou votre profil.
- Aide : le formulaire de contact (« Mes demandes ») ou WhatsApp.`,
  ar: `ChargeLink من AKESN منصة تجريبية لشحن السيارات الكهربائية في لبنان.
- الحجز: افتح الخريطة، اختر شاحناً معتمداً، تحقق من حالة الكهرباء والسعر لكل كيلوواط ساعة وطرق الدفع المقبولة، ثم اطلب الحجز. يقبل المضيف الطلب أو يرفضه وتصلك إشعار.
- الوصول: توجّه إلى الشاحن في موعدك وامسح رمز QR الخاص بالشاحن (أو اتبع ملاحظة الوصول من المضيف) لتسجيل الوصول وبدء جلسة الشحن.
- القراءة: عند انتهاء الشحن يُدخل المضيف القراءة الفعلية بالكيلوواط ساعة. الرقم الظاهر أثناء الشحن تقديري فقط. ترى القراءة والمبلغ قبل أن تؤكد.
- الدفع: تدفع للمضيف مباشرة (نقداً، Whish، OMT أو تحويل مصرفي — حسب ما يقبله المضيف). التطبيق لا يستلم أي دفعة ولا يوجد دفع تلقائي من المحفظة حالياً. لا توجد عمولة للمنصة في المرحلة التجريبية.
- حالة الكهرباء: يحدد المضيف كهرباء الدولة أو المولد أو لا كهرباء. الحالة الأقدم من ست ساعات تظهر كقديمة. لا يمكن حجز شاحن بلا كهرباء، ويُبلَّغ السائقون الحاجزون بالانقطاع.
- كن مضيفاً: اختر "كن مضيفاً" وأضف شاحنك مع صورة وموقع وسعر وطرق الدفع. تراجعه AKESN والتحقق مجاني. ليس لديك شاحن؟ يمكن لـ AKESN توريده وتركيبه — اطلب عرضاً من صفحة الحلول.
- اللغات: العربية والفرنسية والإنجليزية من مبدّل اللغة أو من ملفك الشخصي.
- المساعدة: نموذج التواصل ("طلباتي") أو واتساب.`,
} as const;

export type AssistantLang = keyof typeof ASSISTANT_KNOWLEDGE;
