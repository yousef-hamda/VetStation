/* VetStation admin app. Vanilla JS, no build step. Talks to /api/admin/* with a long-lived HttpOnly session cookie. */

const I18N = {
  he: {
    loginTitle: 'VetStation ניהול', loginSub: 'נכנסים פעם אחת – והטלפון זוכר אתכם.', username: 'שם משתמש', password: 'סיסמה', signIn: 'כניסה', signingIn: 'נכנסים…',
    loginFailed: 'שם המשתמש או הסיסמה שגויים.', tooMany: 'יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.',
    tabToday: 'היום', tabCases: 'מקרים', tabRequests: 'פניות', tabPayments: 'תשלומים', tabMore: 'עוד',
    newCase: 'מקרה חדש', waitingCases: 'ממתינים לתשלום', newRequests: 'פניות חדשות', recentActivity: 'פעילות אחרונה', noActivity: 'עדיין אין תשלומים. פתחו מקרה ושלחו בקשת תשלום.',
    outstanding: (a, n) => `<span class="amt red">${a}</span> ממתינים לתשלום מ־${n} ${n === 1 ? 'מקרה' : 'מקרים'}`, nothingOutstanding: 'אין תשלומים פתוחים. <span class="amt green">הכול שולם.</span>',
    paidLine: (m, t) => `החודש התקבלו <b>${m}</b> · היום <b>${t}</b>`,
    searchCases: 'חיפוש לפי שם, טלפון, חיה או אזור', searchRequests: 'חיפוש פניות', active: 'פעילים', unpaid: 'לא שולם', paid: 'שולם', closed: 'סגורים', all: 'הכול', waiting: 'ממתין', cancelled: 'בוטל',
    noCases: 'אין עדיין מקרים', noCasesHint: 'לחצו על + כדי לפתוח מקרה ראשון.', noCasesFilter: 'אין מקרים בתצוגה הזו.',
    stateNone: 'עוד לא נשלחה בקשת תשלום', stateUnpaid: (a) => `ממתין לתשלום של ${a}`, statePaid: (a) => `שולם ${a}`, stateClosedNote: 'המקרה סגור',
    fullName: 'שם מלא של הלקוח', fullNameHint: 'שם פרטי ושם משפחה – נדרש לתשלום ב־Grow', mobile: 'טלפון נייד', petName: 'שם החיה', area: 'אזור / עיר', petType: 'סוג', dog: 'כלב', cat: 'חתול', other: 'אחר',
    notes: 'פרטי המקרה', customerLanguage: 'שפת הלקוח להודעות', payAfter: 'לשלוח בקשת תשלום מיד אחרי השמירה', addCase: 'הוספת מקרה', saveCase: 'שמירת מקרה', editCase: 'עריכת מקרה', saveChanges: 'שמירת שינויים',
    caseSaved: 'המקרה עודכן.', caseCreated: 'המקרה נוסף לרשימה.', errName: 'כתבו שם פרטי ושם משפחה.', errPhone: 'מספר נייד ישראלי, למשל 050-123-4567.',
    call: 'חיוג', edit: 'עריכה', requestPayment: 'בקשת תשלום', paymentHistory: 'בקשות תשלום', noPayments: 'עדיין לא נשלחה בקשת תשלום למקרה הזה.',
    closeCase: 'סגירת המקרה', reopenCase: 'פתיחה מחדש', deleteCase: 'מחיקה', deleteCaseQ: 'למחוק את המקרה?', deleteCaseText: 'המקרה וכל בקשות התשלום הפתוחות שלו יימחקו.',
    caseClosed: 'המקרה נסגר.', caseReopened: 'המקרה נפתח מחדש.', caseDeleted: 'המקרה נמחק.', cannotDeletePaid: 'למקרה יש תשלום ששולם, לכן אי אפשר למחוק אותו. אפשר לסגור אותו.',
    amount: 'סכום', payNotes: 'עבור מה? (יופיע ללקוח)', sendPayment: 'שליחת בקשת תשלום', sending: 'שולחים…',
    via: (p, parts) => `הקישור יישלח אל ${p} ${parts}.`, viaGrowSms: 'ב־SMS מ־Grow', viaWa: 'בוואטסאפ', viaAnd: ' וגם ', viaManual: (p) => `אחרי היצירה תשלחו את הקישור אל ${p} בוואטסאפ או SMS בלחיצה אחת.`,
    errAmount: 'הזינו סכום בשקלים שלמים.', growMissing: 'חיבור Grow עדיין לא הוגדר, לכן אי אפשר ליצור קישור תשלום. ראו "עוד ← חיבורים".', growFailed: 'Grow לא יצרה את קישור התשלום. בדקו את פרטי הלקוח ונסו שוב.',
    sentTitle: 'בקשת התשלום נשלחה', linkReady: 'קישור התשלום מוכן', sentBy: (p, via, a) => `${a} · נשלח אל ${p} ב־${via}. המקרה יהפוך לירוק כשהלקוח ישלם.`, shareHint: 'שלחו את הקישור ללקוח באחת הדרכים:',
    shareWhatsapp: 'וואטסאפ', shareSms: 'SMS', copyLink: 'העתקת קישור', copied: 'הקישור הועתק.', done: 'סיום',
    waMessage: (n, a, l) => `שלום ${n}, זו בקשת תשלום מ־VetStation (ד״ר חכם) על סך ${a}.\nלתשלום מאובטח: ${l}`,
    markPaid: 'סימון כשולם', markPaidQ: 'איך שולם?', markPaidText: 'השתמשו בזה כשהלקוח שילם מחוץ לקישור.', cash: 'מזומן', bit: 'ביט', transfer: 'העברה בנקאית', card: 'כרטיס אשראי', otherMethod: 'אחר',
    cancelRequest: 'ביטול', cancelRequestQ: 'לבטל את בקשת התשלום?', cancelRequestText: 'הקישור יפסיק להופיע כפתוח. אם הלקוח בכל זאת ישלם, התשלום יירשם.', receipt: 'קבלה', openLink: 'פתיחה',
    markedPaid: 'סומן כשולם.', requestCancelled: 'בקשת התשלום בוטלה.', paidOnline: 'שולם אונליין', paidManual: 'סומן ידנית', smsSent: 'SMS נשלח', waSent: 'וואטסאפ נשלח', waFailed: 'וואטסאפ נכשל',
    rNew: 'חדשות', rDue: 'למעקב', rContacted: 'נוצר קשר', rClosed: 'סגורות', loadMore: 'טעינת עוד', noRequests: 'אין פניות בתצוגה הזו.', pet: 'חיה', service: 'שירות', language: 'שפה',
    grooming: 'טיפוח', vaccinations: 'חיסונים', medical: 'טיפול רפואי', makeCase: 'פתיחת מקרה מהפנייה', openCase: 'מעבר למקרה', status: 'סטטוס', followUp: 'תאריך מעקב', privateNote: 'הערה פנימית',
    save: 'שמירה', saved: 'נשמר.', delete: 'מחיקה', deleteRequestQ: 'למחוק את הפנייה?', deleteRequestText: 'הפנייה תימחק לצמיתות.', requestDeleted: 'הפנייה נמחקה.', exportFailed: 'הייצוא נכשל.',
    month: 'חודש', totals: (p, w, n) => `<b class="green">${p}</b> שולם · <b class="red">${w}</b> ממתין · ${n} בקשות`, noPaymentsLedger: 'אין תשלומים בתצוגה הזו.',
    phoneAlerts: 'התראות לטלפון', pushTitle: 'התראה כשלקוח משלם', pushOn: 'פעיל בטלפון הזה.', pushOff: 'כבוי בטלפון הזה.', pushUnsupported: 'הדפדפן הזה לא תומך בהתראות.', pushDenied: 'ההתראות חסומות בהגדרות הטלפון.',
    pushIos: 'באייפון: קודם מוסיפים את האפליקציה למסך הבית, ואז מפעילים כאן.', enable: 'הפעלה', disable: 'כיבוי', pushTest: 'בדיקת התראה', pushTestHint: 'שולח התראת ניסיון לכל המכשירים.', send: 'שליחה', pushSent: 'התראת ניסיון נשלחה.',
    installTitle: 'אפליקציה במסך הבית', installIos: 'בספארי: כפתור השיתוף ← "הוספה למסך הבית".', installOther: 'מתפריט הדפדפן: "התקנת אפליקציה".', installed: 'מותקנת. נפתחת ישר מהמסך הראשי.', install: 'התקנה',
    connections: 'חיבורים', setupGrow: 'Grow – קישורי תשלום', setupGrowSms: 'Grow שולחת SMS ללקוח', setupCustWa: 'וואטסאפ ללקוח', setupVetWa: 'וואטסאפ לד״ר חכם כשמשלמים', setupVetSms: 'SMS לד״ר חכם כשמשלמים', setupTerms: 'תנאי תשלום ללקוח', setupPush: (n) => `${n} מכשירים מקבלים התראות`, on: 'פעיל', off: 'לא מוגדר',
    preferences: 'העדפות', website: 'האתר', openWebsite: 'פתיחה', account: 'חשבון', signedIn: 'מחוברים בטלפון הזה', signedInHint: 'תישארו מחוברים עד 180 יום.', signOut: 'יציאה',
    signOutAll: 'ניתוק מכל המכשירים', signOutAllHint: 'לשימוש אם טלפון אבד.', signOutAllShort: 'ניתוק הכול', signOutAllQ: 'לנתק את כל המכשירים?',
    notifications: 'התראות', noNotifications: 'אין התראות עדיין.', nPaid: (n, a) => `${n} שילם/ה ${a}`, nSent: (n, a) => `נשלחה בקשת תשלום של ${a} אל ${n}`, nInquiry: (n) => `פנייה חדשה מהאתר: ${n}`,
    close: 'סגירה', cancel: 'ביטול', confirm: 'אישור', loadFailed: 'אין חיבור. מציגים את המידע האחרון.', justPaid: (n, a) => `${n} שילם/ה ${a}`, serverError: 'משהו השתבש. נסו שוב.',
  },
  ar: {
    loginTitle: 'إدارة VetStation', loginSub: 'سجّل الدخول مرة واحدة وسيتذكرك الهاتف.', username: 'اسم المستخدم', password: 'كلمة المرور', signIn: 'دخول', signingIn: 'جارٍ الدخول…',
    loginFailed: 'اسم المستخدم أو كلمة المرور غير صحيحة.', tooMany: 'محاولات كثيرة. حاول مرة أخرى بعد دقائق.',
    tabToday: 'اليوم', tabCases: 'الحالات', tabRequests: 'الطلبات', tabPayments: 'المدفوعات', tabMore: 'المزيد',
    newCase: 'حالة جديدة', waitingCases: 'بانتظار الدفع', newRequests: 'طلبات جديدة', recentActivity: 'آخر النشاطات', noActivity: 'لا توجد مدفوعات بعد. افتح حالة وأرسل طلب دفع.',
    outstanding: (a, n) => `<span class="amt red">${a}</span> بانتظار الدفع من ${n} ${n === 1 ? 'حالة' : 'حالات'}`, nothingOutstanding: 'لا توجد مدفوعات مفتوحة. <span class="amt green">كل شيء مدفوع.</span>',
    paidLine: (m, t) => `هذا الشهر <b>${m}</b> · اليوم <b>${t}</b>`,
    searchCases: 'ابحث بالاسم أو الهاتف أو الحيوان أو المنطقة', searchRequests: 'ابحث في الطلبات', active: 'نشطة', unpaid: 'غير مدفوعة', paid: 'مدفوعة', closed: 'مغلقة', all: 'الكل', waiting: 'بانتظار الدفع', cancelled: 'ملغى',
    noCases: 'لا توجد حالات بعد', noCasesHint: 'اضغط + لفتح أول حالة.', noCasesFilter: 'لا توجد حالات في هذا العرض.',
    stateNone: 'لم يُرسل طلب دفع بعد', stateUnpaid: (a) => `بانتظار دفع ${a}`, statePaid: (a) => `تم دفع ${a}`, stateClosedNote: 'الحالة مغلقة',
    fullName: 'اسم الزبون الكامل', fullNameHint: 'الاسم الأول واسم العائلة – مطلوب للدفع عبر Grow', mobile: 'رقم الجوال', petName: 'اسم الحيوان', area: 'المنطقة / المدينة', petType: 'النوع', dog: 'كلب', cat: 'قط', other: 'آخر',
    notes: 'تفاصيل الحالة', customerLanguage: 'لغة الرسائل للزبون', payAfter: 'إرسال طلب دفع مباشرة بعد الحفظ', addCase: 'إضافة حالة', saveCase: 'حفظ الحالة', editCase: 'تعديل الحالة', saveChanges: 'حفظ التغييرات',
    caseSaved: 'تم تحديث الحالة.', caseCreated: 'أُضيفت الحالة إلى القائمة.', errName: 'اكتب الاسم الأول واسم العائلة.', errPhone: 'رقم جوال إسرائيلي، مثل 050-123-4567.',
    call: 'اتصال', edit: 'تعديل', requestPayment: 'طلب دفع', paymentHistory: 'طلبات الدفع', noPayments: 'لم يُرسل طلب دفع لهذه الحالة بعد.',
    closeCase: 'إغلاق الحالة', reopenCase: 'إعادة فتح', deleteCase: 'حذف', deleteCaseQ: 'حذف الحالة؟', deleteCaseText: 'ستُحذف الحالة وكل طلبات الدفع المفتوحة لها.',
    caseClosed: 'أُغلقت الحالة.', caseReopened: 'أُعيد فتح الحالة.', caseDeleted: 'حُذفت الحالة.', cannotDeletePaid: 'لا يمكن حذف حالة فيها دفعة مدفوعة. يمكنك إغلاقها.',
    amount: 'المبلغ', payNotes: 'مقابل ماذا؟ (يظهر للزبون)', sendPayment: 'إرسال طلب الدفع', sending: 'جارٍ الإرسال…',
    via: (p, parts) => `سيُرسل الرابط إلى ${p} ${parts}.`, viaGrowSms: 'برسالة SMS من Grow', viaWa: 'عبر واتساب', viaAnd: ' و', viaManual: (p) => `بعد الإنشاء أرسل الرابط إلى ${p} عبر واتساب أو SMS بضغطة واحدة.`,
    errAmount: 'أدخل المبلغ بالشيكل الكامل.', growMissing: 'لم يتم ربط Grow بعد، لذا لا يمكن إنشاء رابط دفع. راجع "المزيد ← الاتصالات".', growFailed: 'لم ينشئ Grow رابط الدفع. تحقق من بيانات الزبون وحاول مجدداً.',
    sentTitle: 'تم إرسال طلب الدفع', linkReady: 'رابط الدفع جاهز', sentBy: (p, via, a) => `${a} · أُرسل إلى ${p} عبر ${via}. ستصبح الحالة خضراء عند الدفع.`, shareHint: 'أرسل الرابط للزبون بإحدى الطرق:',
    shareWhatsapp: 'واتساب', shareSms: 'SMS', copyLink: 'نسخ الرابط', copied: 'تم نسخ الرابط.', done: 'تم',
    waMessage: (n, a, l) => `مرحباً ${n}، هذا طلب دفع من VetStation (د. حكم) بمبلغ ${a}.\nللدفع الآمن: ${l}`,
    markPaid: 'تحديد كمدفوع', markPaidQ: 'كيف تم الدفع؟', markPaidText: 'استخدم هذا عندما يدفع الزبون خارج الرابط.', cash: 'نقداً', bit: 'Bit', transfer: 'تحويل بنكي', card: 'بطاقة ائتمان', otherMethod: 'أخرى',
    cancelRequest: 'إلغاء', cancelRequestQ: 'إلغاء طلب الدفع؟', cancelRequestText: 'لن يظهر الرابط كمفتوح. إذا دفع الزبون رغم ذلك سيُسجل الدفع.', receipt: 'الإيصال', openLink: 'فتح',
    markedPaid: 'تم التحديد كمدفوع.', requestCancelled: 'أُلغي طلب الدفع.', paidOnline: 'مدفوع إلكترونياً', paidManual: 'حُدد يدوياً', smsSent: 'أُرسلت SMS', waSent: 'أُرسل واتساب', waFailed: 'فشل واتساب',
    rNew: 'جديدة', rDue: 'للمتابعة', rContacted: 'تم التواصل', rClosed: 'مغلقة', loadMore: 'تحميل المزيد', noRequests: 'لا توجد طلبات في هذا العرض.', pet: 'الحيوان', service: 'الخدمة', language: 'اللغة',
    grooming: 'عناية بالشعر', vaccinations: 'تطعيمات', medical: 'رعاية طبية', makeCase: 'فتح حالة من الطلب', openCase: 'الانتقال إلى الحالة', status: 'الحالة', followUp: 'تاريخ المتابعة', privateNote: 'ملاحظة داخلية',
    save: 'حفظ', saved: 'تم الحفظ.', delete: 'حذف', deleteRequestQ: 'حذف الطلب؟', deleteRequestText: 'سيُحذف الطلب نهائياً.', requestDeleted: 'حُذف الطلب.', exportFailed: 'فشل التصدير.',
    month: 'الشهر', totals: (p, w, n) => `<b class="green">${p}</b> مدفوع · <b class="red">${w}</b> بانتظار الدفع · ${n} طلبات`, noPaymentsLedger: 'لا توجد مدفوعات في هذا العرض.',
    phoneAlerts: 'إشعارات الهاتف', pushTitle: 'إشعار عند الدفع', pushOn: 'مفعّل على هذا الهاتف.', pushOff: 'متوقف على هذا الهاتف.', pushUnsupported: 'هذا المتصفح لا يدعم الإشعارات.', pushDenied: 'الإشعارات محظورة في إعدادات الهاتف.',
    pushIos: 'في الآيفون: أضف التطبيق إلى الشاشة الرئيسية أولاً ثم فعّل هنا.', enable: 'تفعيل', disable: 'إيقاف', pushTest: 'إشعار تجريبي', pushTestHint: 'يرسل إشعاراً تجريبياً لكل الأجهزة.', send: 'إرسال', pushSent: 'أُرسل إشعار تجريبي.',
    installTitle: 'تطبيق على الشاشة الرئيسية', installIos: 'في سفاري: زر المشاركة ← "إضافة إلى الشاشة الرئيسية".', installOther: 'من قائمة المتصفح: "تثبيت التطبيق".', installed: 'مثبّت. يفتح مباشرة من الشاشة الرئيسية.', install: 'تثبيت',
    connections: 'الاتصالات', setupGrow: 'Grow – روابط الدفع', setupGrowSms: 'Grow يرسل SMS للزبون', setupCustWa: 'واتساب للزبون', setupVetWa: 'واتساب للدكتور حكم عند الدفع', setupVetSms: 'SMS للدكتور حكم عند الدفع', setupTerms: 'شروط الدفع للزبون', setupPush: (n) => `${n} أجهزة تستقبل الإشعارات`, on: 'مفعّل', off: 'غير مُعد',
    preferences: 'التفضيلات', website: 'الموقع', openWebsite: 'فتح', account: 'الحساب', signedIn: 'متصل على هذا الهاتف', signedInHint: 'ستبقى متصلاً حتى 180 يوماً.', signOut: 'خروج',
    signOutAll: 'فصل كل الأجهزة', signOutAllHint: 'للاستخدام إذا فُقد هاتف.', signOutAllShort: 'فصل الكل', signOutAllQ: 'فصل كل الأجهزة؟',
    notifications: 'الإشعارات', noNotifications: 'لا توجد إشعارات بعد.', nPaid: (n, a) => `${n} دفع ${a}`, nSent: (n, a) => `أُرسل طلب دفع ${a} إلى ${n}`, nInquiry: (n) => `طلب جديد من الموقع: ${n}`,
    close: 'إغلاق', cancel: 'إلغاء', confirm: 'تأكيد', loadFailed: 'لا يوجد اتصال. نعرض آخر البيانات.', justPaid: (n, a) => `${n} دفع ${a}`, serverError: 'حدث خطأ. حاول مجدداً.',
  },
  en: {
    loginTitle: 'VetStation Admin', loginSub: 'Sign in once — this phone remembers you.', username: 'Username', password: 'Password', signIn: 'Sign in', signingIn: 'Signing in…',
    loginFailed: 'Wrong username or password.', tooMany: 'Too many attempts. Try again in a few minutes.',
    tabToday: 'Today', tabCases: 'Cases', tabRequests: 'Requests', tabPayments: 'Payments', tabMore: 'More',
    newCase: 'New case', waitingCases: 'Waiting to pay', newRequests: 'New requests', recentActivity: 'Recent activity', noActivity: 'No payments yet. Open a case and send a payment request.',
    outstanding: (a, n) => `<span class="amt red">${a}</span> waiting from ${n} ${n === 1 ? 'case' : 'cases'}`, nothingOutstanding: 'Nothing outstanding. <span class="amt green">Everything is paid.</span>',
    paidLine: (m, t) => `Paid this month <b>${m}</b> · today <b>${t}</b>`,
    searchCases: 'Search name, phone, pet or area', searchRequests: 'Search requests', active: 'Active', unpaid: 'Unpaid', paid: 'Paid', closed: 'Closed', all: 'All', waiting: 'Waiting', cancelled: 'Cancelled',
    noCases: 'No cases yet', noCasesHint: 'Tap + to open your first case.', noCasesFilter: 'No cases in this view.',
    stateNone: 'No payment requested yet', stateUnpaid: (a) => `Waiting for ${a}`, statePaid: (a) => `Paid ${a}`, stateClosedNote: 'Case closed',
    fullName: 'Customer full name', fullNameHint: 'First and last name — Grow needs both', mobile: 'Mobile number', petName: 'Pet name', area: 'Area / city', petType: 'Type', dog: 'Dog', cat: 'Cat', other: 'Other',
    notes: 'Case details', customerLanguage: 'Customer message language', payAfter: 'Request payment right after saving', addCase: 'Add case', saveCase: 'Save case', editCase: 'Edit case', saveChanges: 'Save changes',
    caseSaved: 'Case updated.', caseCreated: 'Case added to the list.', errName: 'Enter a first and last name.', errPhone: 'Israeli mobile number, e.g. 050-123-4567.',
    call: 'Call', edit: 'Edit', requestPayment: 'Request payment', paymentHistory: 'Payment requests', noPayments: 'No payment requested for this case yet.',
    closeCase: 'Close case', reopenCase: 'Reopen case', deleteCase: 'Delete', deleteCaseQ: 'Delete this case?', deleteCaseText: 'The case and any open payment requests will be removed.',
    caseClosed: 'Case closed.', caseReopened: 'Case reopened.', caseDeleted: 'Case deleted.', cannotDeletePaid: 'This case has a completed payment, so it can’t be deleted. Close it instead.',
    amount: 'Amount', payNotes: 'What is it for? (the customer sees this)', sendPayment: 'Send payment request', sending: 'Sending…',
    via: (p, parts) => `The link goes to ${p} ${parts}.`, viaGrowSms: 'by SMS from Grow', viaWa: 'on WhatsApp', viaAnd: ' and ', viaManual: (p) => `After it’s created, send the link to ${p} on WhatsApp or SMS with one tap.`,
    errAmount: 'Enter a whole-shekel amount.', growMissing: 'Grow isn’t connected yet, so payment links can’t be created. See More → Connections.', growFailed: 'Grow didn’t create the payment link. Check the customer details and try again.',
    sentTitle: 'Payment request sent', linkReady: 'Payment link ready', sentBy: (p, via, a) => `${a} · sent to ${p} by ${via}. The case turns green when they pay.`, shareHint: 'Send the link to the customer:',
    shareWhatsapp: 'WhatsApp', shareSms: 'SMS', copyLink: 'Copy link', copied: 'Link copied.', done: 'Done',
    waMessage: (n, a, l) => `Hi ${n}, this is a payment request from VetStation (Dr. Hakam) for ${a}.\nPay securely: ${l}`,
    markPaid: 'Mark paid', markPaidQ: 'How was it paid?', markPaidText: 'Use this when the customer paid outside the link.', cash: 'Cash', bit: 'Bit', transfer: 'Bank transfer', card: 'Credit card', otherMethod: 'Other',
    cancelRequest: 'Cancel', cancelRequestQ: 'Cancel this payment request?', cancelRequestText: 'It will no longer show as open. If the customer still pays, the payment is recorded.', receipt: 'Receipt', openLink: 'Open',
    markedPaid: 'Marked as paid.', requestCancelled: 'Payment request cancelled.', paidOnline: 'Paid online', paidManual: 'Marked by hand', smsSent: 'SMS sent', waSent: 'WhatsApp sent', waFailed: 'WhatsApp failed',
    rNew: 'New', rDue: 'Follow-up', rContacted: 'Contacted', rClosed: 'Closed', loadMore: 'Load more', noRequests: 'No requests in this view.', pet: 'Pet', service: 'Service', language: 'Language',
    grooming: 'Grooming', vaccinations: 'Vaccinations', medical: 'Medical care', makeCase: 'Open a case from this request', openCase: 'Go to case', status: 'Status', followUp: 'Follow-up date', privateNote: 'Private note',
    save: 'Save', saved: 'Saved.', delete: 'Delete', deleteRequestQ: 'Delete this request?', deleteRequestText: 'The request will be permanently deleted.', requestDeleted: 'Request deleted.', exportFailed: 'Export failed.',
    month: 'Month', totals: (p, w, n) => `<b class="green">${p}</b> paid · <b class="red">${w}</b> waiting · ${n} requests`, noPaymentsLedger: 'No payments in this view.',
    phoneAlerts: 'Phone alerts', pushTitle: 'Alert me when a customer pays', pushOn: 'On for this phone.', pushOff: 'Off for this phone.', pushUnsupported: 'This browser doesn’t support notifications.', pushDenied: 'Notifications are blocked in phone settings.',
    pushIos: 'On iPhone, add the app to the Home Screen first, then turn this on.', enable: 'Turn on', disable: 'Turn off', pushTest: 'Test alert', pushTestHint: 'Sends a test alert to every device.', send: 'Send', pushSent: 'Test alert sent.',
    installTitle: 'Home Screen app', installIos: 'In Safari: Share → “Add to Home Screen”.', installOther: 'From the browser menu: “Install app”.', installed: 'Installed. Opens straight from the Home Screen.', install: 'Install',
    connections: 'Connections', setupGrow: 'Grow payment links', setupGrowSms: 'Grow texts the customer', setupCustWa: 'WhatsApp to customer', setupVetWa: 'WhatsApp to Dr. Hakam on payment', setupVetSms: 'SMS to Dr. Hakam on payment', setupTerms: 'Payment terms for customers', setupPush: (n) => `${n} devices receive alerts`, on: 'On', off: 'Not set up',
    preferences: 'Preferences', website: 'Website', openWebsite: 'Open', account: 'Account', signedIn: 'Signed in on this phone', signedInHint: 'You stay signed in for up to 180 days.', signOut: 'Sign out',
    signOutAll: 'Sign out everywhere', signOutAllHint: 'Use this if a phone is lost.', signOutAllShort: 'Sign out all', signOutAllQ: 'Sign out on every device?',
    notifications: 'Notifications', noNotifications: 'No notifications yet.', nPaid: (n, a) => `${n} paid ${a}`, nSent: (n, a) => `Payment request for ${a} sent to ${n}`, nInquiry: (n) => `New website request: ${n}`,
    close: 'Close', cancel: 'Cancel', confirm: 'Confirm', loadFailed: 'No connection. Showing the latest data.', justPaid: (n, a) => `${n} paid ${a}`, serverError: 'Something went wrong. Try again.',
  },
};

// ---------- State ----------
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const store = {
  get(key, fallback = null) { try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} },
  drop(key) { try { localStorage.removeItem(key); } catch {} },
};
const state = {
  locale: ['he', 'ar', 'en'].includes(store.get('vs-locale')) ? store.get('vs-locale') : (['he', 'ar', 'en'].includes(localStorage.getItem('vetstation-language')) ? localStorage.getItem('vetstation-language') : 'he'),
  tab: 'today', caseFilter: 'active', caseQuery: '', requestFilter: 'new', requestQuery: '', requestPage: 0, requests: [],
  payFilter: 'all', payMonth: '', overview: store.get('vs-cache-overview'), cases: store.get('vs-cache-cases', []), caseCounts: {},
  caseStates: new Map(), setup: null, openCase: null, openCaseData: null, editingCase: null, currentRequest: null, lastUnread: null, signedIn: false, installPrompt: null,
};
const t = (key, ...args) => { const v = I18N[state.locale][key] ?? I18N.en[key] ?? key; return typeof v === 'function' ? v(...args) : v; };
const intlLocale = () => ({ he: 'he-IL', ar: 'ar-u-nu-latn', en: 'en-GB' })[state.locale];
const money = (n) => new Intl.NumberFormat(intlLocale(), { style: 'currency', currency: 'ILS', maximumFractionDigits: 0 }).format(Number(n) || 0);
const dateShort = (v) => new Intl.DateTimeFormat(intlLocale(), { day: 'numeric', month: 'short', timeZone: 'Asia/Jerusalem' }).format(new Date(v));
const dateLong = (v) => new Intl.DateTimeFormat(intlLocale(), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Jerusalem' }).format(new Date(v));
const dateTime = (v) => new Intl.DateTimeFormat(intlLocale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' }).format(new Date(v));
function ago(v) {
  const diff = (new Date(v).getTime() - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(intlLocale(), { numeric: 'auto' });
  const abs = Math.abs(diff);
  if (abs < 60) return rtf.format(Math.round(diff), 'second');
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  if (abs < 86400 * 7) return rtf.format(Math.round(diff / 86400), 'day');
  return dateShort(v);
}
function localPhone(value) {
  let d = String(value ?? '').replace(/[^\d+]/g, '');
  if (d.startsWith('+972')) d = `0${d.slice(4)}`; else if (d.startsWith('972')) d = `0${d.slice(3)}`;
  return /^05\d{8}$/.test(d) ? d : null;
}
const prettyPhone = (p) => (/^05\d{8}$/.test(p) ? `${p.slice(0, 3)}-${p.slice(3, 6)}-${p.slice(6)}` : p);
const intlPhone = (p) => { const l = localPhone(p); if (l) return `972${l.slice(1)}`; const d = String(p).replace(/\D/g, ''); return d.startsWith('0') ? `972${d.slice(1)}` : d; };
const firstName = (name) => String(name).trim().split(/\s+/)[0] ?? '';
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) node.append(c.nodeType ? c : document.createTextNode(String(c)));
  return node;
}
const icon = (name, cls = 'i') => { const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', cls); svg.setAttribute('aria-hidden', 'true'); const use = document.createElementNS('http://www.w3.org/2000/svg', 'use'); use.setAttribute('href', `#i-${name}`); svg.append(use); return svg; };
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ---------- API ----------
class ApiError extends Error { constructor(code, status, fields) { super(code); this.code = code; this.status = status; this.fields = fields; } }
async function api(path, { method = 'GET', body, raw = false } = {}) {
  const headers = {};
  if (method !== 'GET') headers['X-VetStation-Admin'] = '1';
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let response;
  setSync('busy');
  try { response = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), credentials: 'same-origin', cache: 'no-store' }); }
  catch { setSync('offline'); throw new ApiError('offline', 0); }
  setSync('');
  if (response.status === 401 && path !== '/api/admin/login') { signedOut(); throw new ApiError('signed_out', 401); }
  if (raw && response.ok) return response;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(data.error ?? 'server_error', response.status, data.fields);
  return data;
}
function setSync(mode) { const dot = $('#sync-dot'); if (dot) dot.className = `sync-dot ${mode}`; }
function errorText(error) {
  if (error.code === 'grow_not_configured') return t('growMissing');
  if (error.code === 'grow_failed') return t('growFailed');
  if (error.code === 'invalid_amount') return t('errAmount');
  if (error.code === 'case_has_payments') return t('cannotDeletePaid');
  if (error.code === 'offline') return t('loadFailed');
  if (error.code === 'too_many_attempts') return t('tooMany');
  return t('serverError');
}

// ---------- Toast ----------
let toastTimer;
function toast(text, kind = '') {
  const node = $('#toast');
  node.textContent = text; node.className = `toast ${kind}`; node.hidden = false;
  node.style.animation = 'none'; void node.offsetWidth; node.style.animation = '';
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { node.hidden = true; }, 3200);
}

// ---------- Sheets ----------
function openSheet(dialog) { if (!dialog.open) dialog.showModal(); dialog.querySelector('.sheet-body')?.scrollTo(0, 0); }
function closeSheet(dialog) {
  if (!dialog.open || dialog.classList.contains('closing')) return;
  dialog.classList.add('closing');
  const finish = () => { dialog.classList.remove('closing'); if (dialog.open) dialog.close(); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return finish();
  dialog.addEventListener('animationend', finish, { once: true });
  setTimeout(finish, 260);
}
for (const dialog of $$('dialog.sheet')) {
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) closeSheet(dialog);
    if (event.target.closest('[data-close]')) closeSheet(dialog);
  });
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); closeSheet(dialog); });
}
function confirmSheet({ title, text = '', ok, danger = false, options = null }) {
  const dialog = $('#confirm-sheet');
  $('#confirm-title').textContent = title; $('#confirm-text').textContent = text;
  const okButton = $('#confirm-ok'); okButton.textContent = ok ?? t('confirm'); okButton.className = `btn ${danger ? 'btn-danger' : 'btn-primary'}`;
  const box = $('#confirm-options'); box.replaceChildren();
  if (options) for (const [index, o] of options.entries()) box.append(el('label', {}, el('input', { type: 'radio', name: 'confirm-choice', value: o.value, checked: index === 0 }), o.label));
  openSheet(dialog);
  return new Promise((resolveChoice) => {
    dialog.addEventListener('close', () => {
      const chosen = box.querySelector('input:checked')?.value ?? null;
      resolveChoice({ ok: dialog.returnValue === 'ok', value: chosen });
      dialog.returnValue = '';
    }, { once: true });
  });
}

// ---------- Translation ----------
function translate() {
  document.documentElement.lang = state.locale;
  document.documentElement.dir = state.locale === 'en' ? 'ltr' : 'rtl';
  for (const node of $$('[data-t]')) node.textContent = t(node.dataset.t);
  $('#case-search').placeholder = t('searchCases');
  $('#request-search').placeholder = t('searchRequests');
  $('#bell').setAttribute('aria-label', t('notifications'));
  $('#request-export').setAttribute('aria-label', 'CSV');
  $('#pay-export').setAttribute('aria-label', 'CSV');
  $('#language').value = state.locale; $('#login-language').value = state.locale;
  renderTitle();
}
function setLocale(locale) {
  state.locale = locale; store.set('vs-locale', locale);
  try { localStorage.setItem('vetstation-language', locale); } catch {}
  translate(); renderAll();
}

// ---------- Navigation ----------
const TABS = ['today', 'cases', 'requests', 'payments', 'more'];
function renderTitle() { $('#view-title').textContent = t({ today: 'tabToday', cases: 'tabCases', requests: 'tabRequests', payments: 'tabPayments', more: 'tabMore' }[state.tab]); }
function go(tab, { push = true } = {}) {
  if (!TABS.includes(tab)) tab = 'today';
  state.tab = tab;
  for (const view of $$('.view')) view.hidden = view.dataset.view !== tab;
  for (const button of $$('.tabbar button')) { if (button.dataset.tab === tab) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current'); }
  $('#fab').hidden = !['today', 'cases'].includes(tab);
  renderTitle();
  if (push) history.replaceState(null, '', tab === 'today' ? '/admin' : `/admin?tab=${tab}`);
  window.scrollTo(0, 0);
  void loadTab(tab);
}
async function loadTab(tab) {
  if (tab === 'today') return loadOverview();
  if (tab === 'cases') return loadCases();
  if (tab === 'requests') return loadRequests(true);
  if (tab === 'payments') return loadPayments();
  if (tab === 'more') return loadMore();
}
function renderAll() {
  renderOverview(); renderCases(); renderRequests(); if (state.ledger) renderPayments(); if (state.setup) renderSetup(); renderPush();
  if (state.openCaseData && $('#case-sheet').open) renderCaseSheet();
}

// ---------- Today ----------
async function loadOverview() {
  try { state.overview = await api('/api/admin/overview'); store.set('vs-cache-overview', state.overview); renderOverview(); handleUnread(state.overview.unread); }
  catch (error) { if (error.code === 'offline') toast(t('loadFailed')); }
}
function renderOverview() {
  const o = state.overview;
  $('#today-date').textContent = dateLong(new Date());
  if (!o) return;
  $('#today-outstanding').innerHTML = o.money.outstanding > 0 ? t('outstanding', escapeHtml(money(o.money.outstanding)), o.cases.waiting) : t('nothingOutstanding');
  $('#today-paid').innerHTML = t('paidLine', escapeHtml(money(o.money.month)), escapeHtml(money(o.money.today)));
  $('#q-unpaid').textContent = o.cases.waiting;
  $('#q-requests').textContent = o.inquiries.new;
  $('#requests-dot').hidden = !o.inquiries.new;
  setBell(o.unread);
  const list = $('#today-recent');
  list.replaceChildren(...(o.recent.length ? o.recent.map(paymentRow) : []));
  if (!o.recent.length) list.after(emptyOnce(list, t('noActivity')));
  else list.nextElementSibling?.classList.contains('empty-slot') && list.nextElementSibling.remove();
}
function emptyOnce(list, text) {
  list.nextElementSibling?.classList.contains('empty-slot') && list.nextElementSibling.remove();
  return el('div', { class: 'empty empty-slot', text });
}
function setBell(count) { const badge = $('#bell-count'); badge.hidden = !count; badge.textContent = count > 9 ? '9+' : String(count); }

// ---------- Cases ----------
let caseSearchTimer;
async function loadCases() {
  const params = new URLSearchParams({ view: state.caseFilter });
  if (state.caseQuery) params.set('q', state.caseQuery);
  try {
    const data = await api(`/api/admin/cases?${params}`);
    const previous = state.caseStates;
    const justPaid = new Set();
    for (const c of data.cases) { if (previous.get(c.id) && previous.get(c.id) !== 'paid' && c.paymentState === 'paid') justPaid.add(c.id); }
    for (const c of data.cases) previous.set(c.id, c.paymentState);
    state.cases = data.cases; state.caseCounts = data.counts;
    if (state.caseFilter === 'active' && !state.caseQuery) store.set('vs-cache-cases', data.cases);
    renderCases(justPaid); handleUnread(data.unread);
  } catch (error) { if (error.code === 'offline') toast(t('loadFailed')); }
}
function caseRow(c, flash) {
  const stateKey = c.status === 'closed' ? 'closed' : c.paymentState;
  const amount = c.paymentState === 'paid' ? c.paidTotal : c.openTotal;
  const sub = [c.petName, c.area].filter(Boolean).join(' · ') || prettyPhone(c.customerPhone);
  const label = c.paymentState === 'paid' ? t('paid') : c.paymentState === 'unpaid' ? t('waiting') : t('stateNone');
  return el('button', { type: 'button', class: `row case-${stateKey}${flash ? ' just-paid' : ''}`, 'data-case': c.id, onclick: () => openCase(c.id) },
    el('span', { class: `lamp ${stateKey}`, 'aria-hidden': 'true' }),
    el('span', { class: 'row-main' }, el('span', { class: 'row-title', text: c.customerName }), el('span', { class: 'row-sub', text: sub })),
    el('span', { class: 'row-end' }, amount ? el('span', { class: 'row-amount', text: money(amount) }) : null, el('span', { class: `state ${c.paymentState}`, text: label })),
    icon('chevron', 'i chev'));
}
function renderCases(justPaid = new Set()) {
  for (const chip of $$('#case-chips .chip')) {
    chip.setAttribute('aria-selected', String(chip.dataset.filter === state.caseFilter));
    const count = state.caseCounts?.[chip.dataset.filter];
    chip.querySelector('b').textContent = count === undefined ? '' : String(count);
  }
  const list = $('#case-list');
  list.replaceChildren(...state.cases.map((c) => caseRow(c, justPaid.has(c.id))));
  const old = list.nextElementSibling?.classList.contains('empty-slot') ? list.nextElementSibling : null; old?.remove();
  if (!state.cases.length) {
    const fresh = state.caseFilter === 'active' && !state.caseQuery && !(state.caseCounts?.closed);
    list.after(el('div', { class: 'empty empty-slot' }, fresh ? el('strong', { text: t('noCases') }) : null, fresh ? t('noCasesHint') : t('noCasesFilter'),
      fresh ? el('div', {}, el('button', { class: 'btn btn-primary', type: 'button', onclick: () => openCaseForm(), text: t('addCase') })) : null));
  }
  for (const id of justPaid) { const c = state.cases.find((x) => x.id === id); if (c) toast(t('justPaid', c.customerName, money(c.paidTotal)), 'good'); }
}

async function openCase(id) {
  state.openCase = id;
  const cached = state.cases.find((c) => c.id === id);
  state.openCaseData = cached ? { case: cached, payments: state.openCaseData?.case?.id === id ? state.openCaseData.payments : null } : null;
  if (state.openCaseData) renderCaseSheet();
  openSheet($('#case-sheet'));
  await refreshCase(id);
}
async function refreshCase(id = state.openCase) {
  if (!id) return;
  try {
    const data = await api(`/api/admin/cases/${id}`);
    const index = state.cases.findIndex((c) => c.id === id);
    if (index >= 0) state.cases[index] = data.case;
    state.caseStates.set(id, data.case.paymentState);
    if (state.openCase === id) { state.openCaseData = data; renderCaseSheet(); }
  } catch (error) {
    if (error.status === 404) { closeSheet($('#case-sheet')); void loadCases(); }
  }
}
function renderCaseSheet() {
  const { case: c, payments } = state.openCaseData;
  const stateKey = c.status === 'closed' ? 'closed' : c.paymentState;
  $('#case-lamp').className = `lamp ${stateKey}`;
  $('#case-name').textContent = c.customerName;
  $('#case-sub').textContent = [prettyPhone(c.customerPhone), c.petName && `${c.petName} · ${t(c.petType)}`, c.area].filter(Boolean).join(' · ');
  const box = $('#case-state'); box.className = `case-state ${c.paymentState}`;
  box.replaceChildren(c.paymentState === 'paid' ? t('statePaid', money(c.paidTotal)) : c.paymentState === 'unpaid' ? t('stateUnpaid', money(c.openTotal)) : t('stateNone'));
  if (c.status === 'closed') box.append(el('small', { text: t('stateClosedNote') }));
  else if (c.paymentState === 'unpaid' && c.paidTotal) box.append(el('small', { text: t('statePaid', money(c.paidTotal)) }));
  $('#case-call').href = `tel:+${intlPhone(c.customerPhone)}`;
  $('#case-whatsapp').href = `https://wa.me/${intlPhone(c.customerPhone)}`;
  $('#case-notes').textContent = c.notes || '';
  $('#case-pay').hidden = c.status === 'closed';
  $('#case-close-toggle').textContent = c.status === 'closed' ? t('reopenCase') : t('closeCase');
  $('#case-delete').hidden = c.paidCount > 0;
  const list = $('#case-payments');
  const old = list.nextElementSibling?.classList.contains('empty-slot') ? list.nextElementSibling : null; old?.remove();
  if (!payments) { list.replaceChildren(); return; }
  list.replaceChildren(...payments.map((p) => paymentItem(p, c)));
  if (!payments.length) list.after(el('div', { class: 'empty empty-slot', text: t('noPayments') }));
}
function shareLinks(p, c) {
  const lang = c?.language ?? state.locale;
  const text = I18N[lang].waMessage(firstName(p.customerName), money(p.amountIls), p.link);
  return { wa: `https://wa.me/${intlPhone(p.customerPhone)}?text=${encodeURIComponent(text)}`, sms: `sms:+${intlPhone(p.customerPhone)}?&body=${encodeURIComponent(text)}` };
}
function deliveryText(p) {
  const parts = [];
  if (p.delivery?.growSms === 'sent') parts.push(t('smsSent'));
  if (p.delivery?.whatsapp === 'sent') parts.push(t('waSent'));
  if (p.delivery?.whatsapp === 'failed') parts.push(t('waFailed'));
  if (p.delivery?.sms === 'sent') parts.push(t('smsSent'));
  return parts.join(' · ');
}
function paymentItem(p, c) {
  const statusLabel = { pending: t('waiting'), paid: t('paid'), cancelled: t('cancelled'), failed: t('cancelled') }[p.status];
  const meta = p.status === 'paid'
    ? [dateTime(p.paidAt), p.paidSource === 'manual' ? `${t('paidManual')} · ${t(p.paymentMethod) ?? p.paymentMethod}` : `${t('paidOnline')}${p.paymentMethod ? ` · ${p.paymentMethod}` : ''}`].join(' · ')
    : [dateTime(p.createdAt), deliveryText(p)].filter(Boolean).join(' · ');
  const actions = el('div', { class: 'pay-actions' });
  if (p.status === 'pending') {
    const links = shareLinks(p, c);
    actions.append(
      el('a', { class: 'btn btn-quiet', href: links.wa, target: '_blank', rel: 'noopener' }, icon('chat'), t('shareWhatsapp')),
      el('a', { class: 'btn btn-quiet', href: links.sms }, icon('sms'), t('shareSms')),
      el('button', { class: 'btn btn-quiet', type: 'button', onclick: () => copyText(p.link) }, icon('copy'), t('copyLink')),
      el('button', { class: 'btn btn-quiet', type: 'button', onclick: () => markPaid(p) }, icon('check'), t('markPaid')),
      el('button', { class: 'btn btn-danger', type: 'button', onclick: () => cancelPayment(p) }, t('cancelRequest')));
  } else if (p.status === 'paid') {
    if (p.receiptUrl) actions.append(el('a', { class: 'btn btn-quiet', href: p.receiptUrl, target: '_blank', rel: 'noopener' }, icon('open'), t('receipt')));
    if (p.officialReceiptUrl) actions.append(el('a', { class: 'btn btn-quiet', href: p.officialReceiptUrl, target: '_blank', rel: 'noopener' }, icon('download'), 'Grow'));
  } else {
    actions.append(el('button', { class: 'btn btn-quiet', type: 'button', onclick: () => markPaid(p) }, icon('check'), t('markPaid')));
  }
  return el('div', { class: 'pay-item' },
    el('div', { class: 'pay-item-top' },
      el('span', { class: `lamp ${p.status === 'paid' ? 'paid' : p.status === 'pending' ? 'unpaid' : 'closed'}`, 'aria-hidden': 'true' }),
      el('span', { class: 'row-main' }, el('span', { class: 'row-title', text: p.description }), el('span', { class: 'row-sub', text: meta })),
      el('span', { class: 'row-end' }, el('span', { class: 'row-amount', text: money(p.amountIls) }), el('span', { class: `state ${p.status}`, text: statusLabel }))),
    actions.childElementCount ? actions : null);
}
async function markPaid(p) {
  const choice = await confirmSheet({ title: t('markPaidQ'), text: t('markPaidText'), ok: t('markPaid'), options: ['cash', 'bit', 'transfer', 'card', 'other'].map((v) => ({ value: v, label: t(v === 'other' ? 'otherMethod' : v) })) });
  if (!choice.ok) return;
  try { await api(`/api/admin/payments/${p.id}/mark-paid`, { method: 'POST', body: { method: choice.value } }); toast(t('markedPaid'), 'good'); await afterPaymentChange(p.caseId); }
  catch (error) { toast(errorText(error), 'bad'); }
}
async function cancelPayment(p) {
  const choice = await confirmSheet({ title: t('cancelRequestQ'), text: t('cancelRequestText'), ok: t('cancelRequest'), danger: true });
  if (!choice.ok) return;
  try { await api(`/api/admin/payments/${p.id}/cancel`, { method: 'POST', body: {} }); toast(t('requestCancelled')); await afterPaymentChange(p.caseId); }
  catch (error) { toast(errorText(error), 'bad'); }
}
async function afterPaymentChange(caseId) {
  await Promise.all([caseId && state.openCase === caseId ? refreshCase(caseId) : null, loadCases(), loadOverview(), state.tab === 'payments' ? loadPayments() : null]);
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast(t('copied')); }
  catch { const area = el('textarea', { style: 'position:fixed;opacity:0' }); area.value = text; document.body.append(area); area.select(); try { document.execCommand('copy'); toast(t('copied')); } catch {} area.remove(); }
}

// Case form (add / edit)
function openCaseForm(existing = null, prefill = null) {
  state.editingCase = existing;
  const form = $('#case-form'); form.reset();
  for (const f of $$('.field', form)) f.classList.remove('invalid');
  $('#case-form-error').textContent = '';
  $('#case-form-title').textContent = existing ? t('editCase') : t('addCase');
  $('#case-form-submit').textContent = existing ? t('saveChanges') : t('saveCase');
  $('#pay-after-wrap').hidden = Boolean(existing);
  const source = existing ?? prefill;
  if (source) {
    form.customerName.value = source.customerName ?? '';
    form.customerPhone.value = source.customerPhone ? prettyPhone(localPhone(source.customerPhone) ?? source.customerPhone) : '';
    form.petName.value = source.petName ?? ''; form.area.value = source.area ?? ''; form.notes.value = source.notes ?? '';
    const pet = $(`input[name="petType"][value="${source.petType ?? 'dog'}"]`, form); if (pet) pet.checked = true;
    const lang = $(`input[name="language"][value="${source.language ?? state.locale}"]`, form); if (lang) lang.checked = true;
    form.inquiryId.value = prefill?.inquiryId ?? '';
  } else {
    const lang = $(`input[name="language"][value="${state.locale}"]`, form); if (lang) lang.checked = true;
  }
  if (!existing) form.payAfter.checked = Boolean(state.setup?.grow ?? true);
  openSheet($('#case-form-sheet'));
  setTimeout(() => form.customerName.focus(), 300);
}
$('#case-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const name = form.customerName.value.trim().replace(/\s+/g, ' ');
  const phone = localPhone(form.customerPhone.value);
  const nameField = form.customerName.closest('.field'); const phoneField = form.customerPhone.closest('.field');
  nameField.classList.toggle('invalid', name.split(' ').length < 2);
  phoneField.classList.toggle('invalid', !phone);
  if (name.split(' ').length < 2) { $('#case-form-error').textContent = t('errName'); form.customerName.focus(); return; }
  if (!phone) { $('#case-form-error').textContent = t('errPhone'); form.customerPhone.focus(); return; }
  const body = { customerName: name, customerPhone: phone, petName: form.petName.value, petType: form.petType.value, area: form.area.value, notes: form.notes.value, language: form.language.value };
  if (form.inquiryId.value) body.inquiryId = form.inquiryId.value;
  const button = $('#case-form-submit'); button.disabled = true;
  try {
    if (state.editingCase) {
      await api(`/api/admin/cases/${state.editingCase.id}`, { method: 'PATCH', body });
      closeSheet($('#case-form-sheet')); toast(t('caseSaved'), 'good'); await refreshCase(state.editingCase.id); void loadCases();
    } else {
      const payAfter = form.payAfter.checked;
      const created = await api('/api/admin/cases', { method: 'POST', body });
      closeSheet($('#case-form-sheet')); toast(t('caseCreated'), 'good');
      state.caseStates.set(created.case.id, created.case.paymentState);
      if (state.tab !== 'cases') go('cases'); else void loadCases();
      void loadOverview();
      state.cases = [created.case, ...state.cases.filter((c) => c.id !== created.case.id)];
      await openCase(created.case.id);
      if (payAfter) openPaySheet();
    }
  } catch (error) {
    $('#case-form-error').textContent = error.code === 'invalid_case' ? (error.fields?.includes('customerPhone') ? t('errPhone') : t('errName')) : errorText(error);
  } finally { button.disabled = false; }
});
$('#case-edit').addEventListener('click', () => openCaseForm(state.openCaseData.case));
$('#case-close-toggle').addEventListener('click', async () => {
  const c = state.openCaseData.case; const next = c.status === 'closed' ? 'active' : 'closed';
  try { await api(`/api/admin/cases/${c.id}`, { method: 'PATCH', body: { status: next } }); toast(next === 'closed' ? t('caseClosed') : t('caseReopened')); await refreshCase(c.id); void loadCases(); void loadOverview(); }
  catch (error) { toast(errorText(error), 'bad'); }
});
$('#case-delete').addEventListener('click', async () => {
  const c = state.openCaseData.case;
  const choice = await confirmSheet({ title: t('deleteCaseQ'), text: `${c.customerName} — ${t('deleteCaseText')}`, ok: t('deleteCase'), danger: true });
  if (!choice.ok) return;
  try { await api(`/api/admin/cases/${c.id}`, { method: 'DELETE' }); closeSheet($('#case-sheet')); state.openCase = null; toast(t('caseDeleted')); void loadCases(); void loadOverview(); }
  catch (error) { toast(errorText(error), 'bad'); }
});

// Payment sheet
const AMOUNTS = [150, 200, 250, 300, 400, 500];
function openPaySheet() {
  const c = state.openCaseData?.case; if (!c) return;
  const form = $('#pay-form'); form.reset();
  $('#pay-error').textContent = '';
  $('#pay-to').textContent = `${c.customerName} · ${prettyPhone(c.customerPhone)}`;
  $('#amount-chips').replaceChildren(...AMOUNTS.map((a) => el('button', { type: 'button', text: money(a), onclick: () => { $('#pay-amount').value = String(a); $('#pay-amount').focus(); } })));
  const s = state.setup;
  const parts = [];
  if (s?.growSms) parts.push(t('viaGrowSms'));
  if (s?.customerWhatsapp) parts.push(t('viaWa'));
  $('#pay-via').textContent = s && !s.grow ? '' : parts.length ? t('via', prettyPhone(c.customerPhone), parts.join(t('viaAnd'))) : t('viaManual', firstName(c.customerName));
  if (s && !s.grow) $('#pay-error').textContent = t('growMissing');
  $('#pay-submit').disabled = Boolean(s && !s.grow);
  openSheet($('#pay-sheet'));
  setTimeout(() => $('#pay-amount').focus(), 320);
}
$('#case-pay').addEventListener('click', openPaySheet);
$('#pay-amount').addEventListener('input', (event) => { event.target.value = event.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 7); });
$('#pay-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const c = state.openCaseData?.case; if (!c) return;
  const amount = Number($('#pay-amount').value);
  if (!Number.isSafeInteger(amount) || amount < 1) { $('#pay-error').textContent = t('errAmount'); $('#pay-amount').focus(); return; }
  const button = $('#pay-submit'); const label = button.querySelector('span'); button.disabled = true; label.textContent = t('sending'); $('#pay-error').textContent = '';
  try {
    const { payment } = await api(`/api/admin/cases/${c.id}/payments`, { method: 'POST', body: { amountIls: amount, notes: event.currentTarget.notes.value } });
    closeSheet($('#pay-sheet'));
    showSent(payment, c);
    void afterPaymentChange(c.id);
  } catch (error) {
    $('#pay-error').textContent = errorText(error);
    if (error.code === 'grow_not_configured') void loadSetup();
  } finally { button.disabled = Boolean(state.setup && !state.setup.grow); label.textContent = t('sendPayment'); }
});
function showSent(payment, c) {
  const parts = [];
  if (payment.delivery?.growSms === 'sent' || payment.delivery?.sms === 'sent') parts.push('SMS');
  if (payment.delivery?.whatsapp === 'sent') parts.push('WhatsApp');
  const sent = parts.length > 0;
  $('#sent-title').textContent = sent ? t('sentTitle') : t('linkReady');
  $('#sent-detail').textContent = sent ? t('sentBy', `${firstName(c.customerName)} (${prettyPhone(c.customerPhone)})`, parts.join(' + '), money(payment.amountIls)) : t('shareHint');
  const links = shareLinks(payment, c);
  $('#share-whatsapp').href = links.wa; $('#share-sms').href = links.sms;
  $('#share-copy').onclick = () => copyText(payment.link);
  openSheet($('#sent-sheet'));
}

// ---------- Requests ----------
let requestSearchTimer;
async function loadRequests(reset) {
  if (reset) { state.requestPage = 0; }
  const params = new URLSearchParams({ status: state.requestFilter, page: String(state.requestPage) });
  if (state.requestQuery) params.set('q', state.requestQuery);
  try {
    const data = await api(`/api/admin/inquiries?${params}`);
    state.requests = reset ? data.inquiries : [...state.requests, ...data.inquiries];
    state.requestSummary = data.summary; state.requestHasMore = data.hasMore;
    renderRequests();
  } catch (error) { if (error.code === 'offline') toast(t('loadFailed')); }
}
function renderRequests() {
  for (const chip of $$('#request-chips .chip')) {
    chip.setAttribute('aria-selected', String(chip.dataset.filter === state.requestFilter));
    const v = state.requestSummary?.[chip.dataset.count ?? chip.querySelector('b').dataset.count];
    chip.querySelector('b').textContent = v === undefined ? '' : String(v);
  }
  const list = $('#request-list');
  list.replaceChildren(...state.requests.map((r) => {
    const due = r.follow_up_at && r.follow_up_at.slice(0, 10) <= today() && r.status !== 'closed';
    return el('button', { type: 'button', class: 'row', onclick: () => openRequest(r) },
      el('span', { class: 'row-main' }, el('span', { class: 'row-title', text: r.customer_name }), el('span', { class: 'row-sub', text: `${r.pet_name} · ${t(r.pet_type)} · ${r.area} · ${t(r.service === 'other' ? 'otherMethod' : r.service)}` })),
      el('span', { class: 'row-end' }, el('span', { class: `state ${due ? 'due' : r.status}`, text: due ? t('rDue') : t({ new: 'rNew', contacted: 'rContacted', closed: 'rClosed' }[r.status]) }), el('span', { class: 'row-meta', text: ago(r.created_at) })),
      icon('chevron', 'i chev'));
  }));
  const old = list.nextElementSibling?.classList.contains('empty-slot') ? list.nextElementSibling : null; old?.remove();
  if (!state.requests.length) list.after(el('div', { class: 'empty empty-slot', text: t('noRequests') }));
  $('#request-more').hidden = !state.requestHasMore;
}
function openRequest(r) {
  state.currentRequest = r;
  $('#request-name').textContent = r.customer_name;
  $('#request-when').textContent = dateTime(r.created_at);
  const facts = [[t('mobile'), r.phone], [t('pet'), `${r.pet_name} · ${t(r.pet_type)}`], [t('area'), r.area], [t('service'), t(r.service === 'other' ? 'otherMethod' : r.service)], [t('language'), r.language.toUpperCase()]];
  $('#request-facts').replaceChildren(...facts.flatMap(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })]));
  $('#request-message').textContent = r.message;
  $('#request-call').href = `tel:${r.phone.replace(/[^+\d]/g, '')}`;
  $('#request-whatsapp').href = `https://wa.me/${intlPhone(r.phone)}`;
  $('#request-to-case').textContent = r.case_id ? t('openCase') : t('makeCase');
  for (const radio of $$('input[name="rstatus"]')) radio.checked = radio.value === r.status;
  $('#request-follow').value = r.follow_up_at ? r.follow_up_at.slice(0, 10) : '';
  $('#request-note').value = r.internal_note ?? '';
  $('#request-error').textContent = '';
  openSheet($('#request-sheet'));
}
$('#request-to-case').addEventListener('click', async () => {
  const r = state.currentRequest; closeSheet($('#request-sheet'));
  if (r.case_id) { go('cases'); await openCase(r.case_id); return; }
  openCaseForm(null, { customerName: r.customer_name, customerPhone: r.phone, petName: r.pet_name, petType: r.pet_type, area: r.area, notes: r.message, language: r.language, inquiryId: r.id });
});
$('#request-save').addEventListener('click', async () => {
  const r = state.currentRequest; const button = $('#request-save'); button.disabled = true;
  try {
    await api(`/api/admin/inquiries/${r.id}`, { method: 'PATCH', body: { status: $('input[name="rstatus"]:checked')?.value ?? r.status, internalNote: $('#request-note').value, followUpAt: $('#request-follow').value } });
    closeSheet($('#request-sheet')); toast(t('saved'), 'good'); void loadRequests(true); void loadOverview();
  } catch (error) { $('#request-error').textContent = errorText(error); } finally { button.disabled = false; }
});
$('#request-delete').addEventListener('click', async () => {
  const r = state.currentRequest;
  const choice = await confirmSheet({ title: t('deleteRequestQ'), text: `${r.customer_name} — ${t('deleteRequestText')}`, ok: t('delete'), danger: true });
  if (!choice.ok) return;
  try { await api(`/api/admin/inquiries/${r.id}`, { method: 'DELETE' }); closeSheet($('#request-sheet')); toast(t('requestDeleted')); void loadRequests(true); void loadOverview(); }
  catch (error) { toast(errorText(error), 'bad'); }
});
$('#request-more').addEventListener('click', () => { state.requestPage++; void loadRequests(false); });

async function downloadCsv(path, filename) {
  try {
    const response = await api(path, { raw: true });
    const blob = await response.blob(); const url = URL.createObjectURL(blob);
    const link = el('a', { href: url, download: filename }); document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  } catch { toast(t('exportFailed'), 'bad'); }
}
$('#request-export').addEventListener('click', () => downloadCsv('/api/admin/export.csv', 'vetstation-requests.csv'));
$('#pay-export').addEventListener('click', () => downloadCsv('/api/admin/payments.csv', 'vetstation-payments.csv'));

// ---------- Payments ledger ----------
async function loadPayments() {
  if (!state.payMonth) { state.payMonth = today().slice(0, 7); $('#pay-month').value = state.payMonth; }
  const params = new URLSearchParams();
  if (state.payFilter !== 'all') params.set('status', state.payFilter);
  if (state.payMonth) params.set('month', state.payMonth);
  try { state.ledger = await api(`/api/admin/payments?${params}`); renderPayments(); }
  catch (error) { if (error.code === 'offline') toast(t('loadFailed')); }
}
function paymentRow(p) {
  const lampKey = p.status === 'paid' ? 'paid' : p.status === 'pending' ? 'unpaid' : 'closed';
  return el('button', { type: 'button', class: `row case-${lampKey === 'unpaid' ? 'unpaid' : lampKey}`, onclick: () => (p.caseId ? openCase(p.caseId) : null) },
    el('span', { class: `lamp ${lampKey}`, 'aria-hidden': 'true' }),
    el('span', { class: 'row-main' }, el('span', { class: 'row-title', text: p.customerName }), el('span', { class: 'row-sub', text: p.description })),
    el('span', { class: 'row-end' }, el('span', { class: 'row-amount', text: money(p.amountIls) }), el('span', { class: 'row-meta', text: ago(p.paidAt ?? p.createdAt) })));
}
function renderPayments() {
  for (const chip of $$('#pay-chips .chip')) chip.setAttribute('aria-selected', String(chip.dataset.filter === state.payFilter));
  const data = state.ledger; if (!data) return;
  $('#pay-totals').innerHTML = t('totals', escapeHtml(money(data.totals.paid)), escapeHtml(money(data.totals.pending)), data.totals.count);
  const list = $('#pay-list');
  list.replaceChildren(...data.payments.map(paymentRow));
  const old = list.nextElementSibling?.classList.contains('empty-slot') ? list.nextElementSibling : null; old?.remove();
  if (!data.payments.length) list.after(el('div', { class: 'empty empty-slot', text: t('noPaymentsLedger') }));
}
$('#pay-month').addEventListener('change', (event) => { state.payMonth = event.target.value; void loadPayments(); });

// ---------- More: setup, push, install, account ----------
async function loadSetup() { try { state.setup = await api('/api/admin/setup'); renderSetup(); } catch {} }
async function loadMore() { await loadSetup(); renderPush(); renderInstall(); }
function renderSetup() {
  const s = state.setup; if (!s) return;
  const rows = [['setupGrow', s.grow], ['setupGrowSms', s.growSms], ['setupCustWa', s.customerWhatsapp], ['setupVetWa', s.vetWhatsapp], ['setupVetSms', s.vetSms], ['setupTerms', s.terms]];
  $('#setup-list').replaceChildren(
    ...rows.map(([key, on]) => el('div', { class: 'group-row' }, el('strong', { text: t(key) }), el('span', { class: `setup-state ${on ? 'on' : 'off'}` }, el('span', { class: 'lamp' }), on ? t('on') : t('off')))),
    el('div', { class: 'group-row' }, el('strong', { text: t('setupPush', s.pushDevices) }), el('span', { class: `setup-state ${s.pushDevices ? 'on' : 'off'}` }, el('span', { class: 'lamp' }), s.pushDevices ? t('on') : t('off'))));
}
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
async function currentSubscription() { if (!pushSupported()) return null; const reg = await navigator.serviceWorker.ready; return reg.pushManager.getSubscription(); }
async function renderPush() {
  const status = $('#push-status'); const toggle = $('#push-toggle');
  if (!status) return;
  if (!pushSupported()) { status.textContent = isIos() && !isStandalone() ? t('pushIos') : t('pushUnsupported'); toggle.hidden = true; $('#push-test-row').hidden = true; return; }
  if (Notification.permission === 'denied') { status.textContent = t('pushDenied'); toggle.hidden = true; $('#push-test-row').hidden = true; return; }
  const sub = await currentSubscription().catch(() => null);
  toggle.hidden = false;
  status.textContent = sub ? t('pushOn') : t('pushOff');
  toggle.textContent = sub ? t('disable') : t('enable');
  toggle.className = sub ? 'btn btn-quiet' : 'btn btn-primary';
  $('#push-test-row').hidden = !sub;
}
function base64ToBytes(b64) { const pad = '='.repeat((4 - (b64.length % 4)) % 4); const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(raw, (c) => c.charCodeAt(0)); }
$('#push-toggle').addEventListener('click', async () => {
  const button = $('#push-toggle'); button.disabled = true;
  try {
    const existing = await currentSubscription();
    if (existing) { await api('/api/admin/push/unsubscribe', { method: 'POST', body: { endpoint: existing.endpoint } }); await existing.unsubscribe(); }
    else {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') { await renderPush(); return; }
      const { publicKey } = await api('/api/admin/push/key');
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ToBytes(publicKey) });
      await api('/api/admin/push/subscribe', { method: 'POST', body: sub.toJSON() });
      toast(t('pushOn'), 'good');
    }
  } catch (error) { toast(error instanceof ApiError ? errorText(error) : t('pushUnsupported'), 'bad'); }
  finally { button.disabled = false; await renderPush(); void loadSetup(); }
});
$('#push-test').addEventListener('click', async () => {
  try { await api('/api/admin/push/test', { method: 'POST', body: {} }); toast(t('pushSent')); } catch (error) { toast(errorText(error), 'bad'); }
});
function renderInstall() {
  const hint = $('#install-hint'); const button = $('#install-button');
  if (isStandalone()) { hint.textContent = t('installed'); button.hidden = true; return; }
  if (state.installPrompt) { hint.textContent = t('installOther'); button.hidden = false; return; }
  hint.textContent = isIos() ? t('installIos') : t('installOther'); button.hidden = true;
}
window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); state.installPrompt = event; renderInstall(); });
$('#install-button').addEventListener('click', async () => { if (!state.installPrompt) return; state.installPrompt.prompt(); await state.installPrompt.userChoice.catch(() => null); state.installPrompt = null; renderInstall(); });
$('#language').addEventListener('change', (event) => setLocale(event.target.value));
$('#login-language').addEventListener('change', (event) => setLocale(event.target.value));
$('#logout').addEventListener('click', async () => { await api('/api/admin/logout', { method: 'POST', body: {} }).catch(() => {}); signedOut(); });
$('#logout-all').addEventListener('click', async () => {
  const choice = await confirmSheet({ title: t('signOutAllQ'), text: t('signOutAllHint'), ok: t('signOutAllShort'), danger: true });
  if (!choice.ok) return;
  await api('/api/admin/logout', { method: 'POST', body: { everywhere: true } }).catch(() => {}); signedOut();
});

// ---------- Notifications ----------
async function openAlerts() {
  openSheet($('#alerts-sheet'));
  try {
    const { notifications } = await api('/api/admin/notifications');
    const list = $('#alerts-list');
    list.replaceChildren(...notifications.map((n) => {
      const text = n.kind === 'paid' ? t('nPaid', n.customerName, money(n.amountIls)) : n.kind === 'sent' ? t('nSent', n.customerName, money(n.amountIls)) : t('nInquiry', n.customerName);
      const lampKey = n.kind === 'paid' ? 'paid' : n.kind === 'sent' ? 'unpaid' : 'closed';
      return el('button', { type: 'button', class: 'row', onclick: () => { closeSheet($('#alerts-sheet')); if (n.caseId) { go('cases'); void openCase(n.caseId); } else if (n.kind === 'inquiry') go('requests'); } },
        el('span', { class: `lamp ${lampKey}`, 'aria-hidden': 'true' }),
        el('span', { class: 'row-main' }, el('span', { class: 'row-title', text, style: n.read ? 'font-weight:500' : null }), el('span', { class: 'row-sub', text: n.detail })),
        el('span', { class: 'row-end' }, el('span', { class: 'row-meta', text: ago(n.createdAt) })));
    }));
    const old = list.nextElementSibling?.classList.contains('empty-slot') ? list.nextElementSibling : null; old?.remove();
    if (!notifications.length) list.after(el('div', { class: 'empty empty-slot', text: t('noNotifications') }));
    if (notifications.some((n) => !n.read)) { await api('/api/admin/notifications/read', { method: 'POST', body: {} }); state.lastUnread = 0; setBell(0); }
  } catch {}
}
$('#bell').addEventListener('click', openAlerts);
async function handleUnread(count) {
  if (typeof count !== 'number') return;
  setBell(count);
  if (state.lastUnread !== null && count > state.lastUnread) {
    try {
      const { notifications } = await api('/api/admin/notifications');
      const newest = notifications.find((n) => !n.read);
      if (newest?.kind === 'paid') { toast(t('justPaid', newest.customerName, money(newest.amountIls)), 'good'); if (navigator.vibrate) navigator.vibrate([60, 40, 60]); }
      else if (newest?.kind === 'inquiry') toast(t('nInquiry', newest.customerName));
      if (state.tab !== 'cases') void loadCases();
      if (state.openCase && newest?.caseId === state.openCase) void refreshCase();
    } catch {}
  }
  state.lastUnread = count;
}

// ---------- Session ----------
function showApp() {
  state.signedIn = true; store.set('vs-session', true);
  $('#login').hidden = true; $('#app').hidden = false; $('#boot').hidden = true;
}
function signedOut() {
  state.signedIn = false; store.drop('vs-session'); store.drop('vs-cache-overview'); store.drop('vs-cache-cases');
  state.cases = []; state.overview = null; state.openCase = null; state.openCaseData = null; state.lastUnread = null; state.caseStates.clear();
  for (const d of $$('dialog[open]')) d.close();
  $('#app').hidden = true; $('#boot').hidden = true; $('#login').hidden = false;
  $('#login-form').reset(); $('#login-button').textContent = t('signIn');
}
$('#login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget; const button = $('#login-button');
  $('#login-error').textContent = '';
  if (!form.username.value.trim() || !form.password.value) { $('#login-error').textContent = t('loginFailed'); return; }
  button.disabled = true; button.textContent = t('signingIn');
  try {
    await api('/api/admin/login', { method: 'POST', body: { username: form.username.value.trim(), password: form.password.value } });
    showApp(); await startApp();
  } catch (error) {
    $('#login-error').textContent = error.code === 'too_many_attempts' ? t('tooMany') : error.code === 'invalid_credentials' ? t('loginFailed') : errorText(error);
  } finally { button.disabled = false; button.textContent = t('signIn'); }
});

// ---------- Wiring ----------
for (const button of $$('.tabbar button')) button.addEventListener('click', () => go(button.dataset.tab));
$('#fab').addEventListener('click', () => openCaseForm());
for (const button of $$('[data-action="new-case"]')) button.addEventListener('click', () => openCaseForm());
for (const button of $$('[data-goto]')) button.addEventListener('click', () => { if (button.dataset.filter) state.caseFilter = button.dataset.filter; go(button.dataset.goto); });
for (const chip of $$('#case-chips .chip')) chip.addEventListener('click', () => { state.caseFilter = chip.dataset.filter; renderCases(); void loadCases(); });
for (const chip of $$('#request-chips .chip')) chip.addEventListener('click', () => { state.requestFilter = chip.dataset.filter; renderRequests(); void loadRequests(true); });
for (const chip of $$('#pay-chips .chip')) chip.addEventListener('click', () => { state.payFilter = chip.dataset.filter; renderPayments(); void loadPayments(); });
$('#case-search').addEventListener('input', (event) => { clearTimeout(caseSearchTimer); caseSearchTimer = setTimeout(() => { state.caseQuery = event.target.value.trim(); void loadCases(); }, 220); });
$('#request-search').addEventListener('input', (event) => { clearTimeout(requestSearchTimer); requestSearchTimer = setTimeout(() => { state.requestQuery = event.target.value.trim(); void loadRequests(true); }, 220); });
for (const chip of $$('#request-chips .chip')) chip.dataset.count = chip.querySelector('b').dataset.count;
window.addEventListener('scroll', () => $('.appbar').classList.toggle('scrolled', window.scrollY > 4), { passive: true });

// Live refresh: poll while visible, refresh immediately when the app returns to the foreground or a push arrives.
async function tick() {
  if (!state.signedIn || document.visibilityState !== 'visible') return;
  await Promise.all([loadOverview(), state.tab === 'cases' ? loadCases() : null, state.tab === 'payments' ? loadPayments() : null, state.openCase && $('#case-sheet').open ? refreshCase() : null]);
}
setInterval(tick, 12_000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void tick(); });
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/admin-sw.js', { scope: '/admin' }).catch(() => {});
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data?.type === 'vs-refresh') void tick();
    if (event.data?.type === 'vs-open') { history.replaceState(null, '', event.data.url); void routeFromUrl(); }
  });
}
$('#case-sheet').addEventListener('close', () => { state.openCase = null; });

async function routeFromUrl() {
  const params = new URLSearchParams(location.search);
  const caseId = params.get('case');
  if (caseId) { go('cases', { push: false }); history.replaceState(null, '', '/admin?tab=cases'); await openCase(caseId); return; }
  go(TABS.includes(params.get('tab')) ? params.get('tab') : 'today', { push: false });
  if (params.get('action') === 'new-case') { history.replaceState(null, '', '/admin'); openCaseForm(); }
}
async function startApp() {
  await Promise.all([loadSetup(), loadOverview(), loadCases()]);
  await routeFromUrl();
}

// ---------- Boot ----------
translate();
renderOverview(); renderCases();
(async () => {
  if (store.get('vs-session')) {
    // Signed in before on this device: show the cached app immediately, then refresh in the background.
    showApp();
    await startApp();
  } else {
    try { await api('/api/admin/setup').then((s) => { state.setup = s; }); showApp(); await startApp(); }
    catch { signedOut(); }
  }
})();
