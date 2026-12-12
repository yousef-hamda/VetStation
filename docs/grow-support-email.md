# Email to Grow support

**To:** Grow support (from the Grow app/website: “צור קשר” / support), or reply in the existing Grow support chat
**From:** vets.station@gmail.com

---

**נושא:** בקשה להפעלת API ליצירת קישורי תשלום ושליחת SMS – VetStation, חשבון 10947818

שלום רב,

שמי ד״ר חכם אבו הוויג׳, בעל העסק **VetStation** – שירות וטרינרי בביקורי בית. מספר החשבון שלנו ב־Grow: **10947818**. טלפון: **058-445-8008**. דוא״ל: **vets.station@gmail.com**.

אנחנו מחברים את מערכת הניהול של האתר שלנו, https://vetstation.net, ל־Grow. כך נוכל לשלוח ללקוחות קישורי תשלום ישירות מהמערכת ולקבל עדכון אוטומטי כשהם משלמים. נשמח לעזרתכם בנושאים הבאים:

**1. הפעלת API**
- הפעלת הרשאת API לחשבון שלנו ליצירת קישורי תשלום (createPaymentLink / Light Server).
- **userId**, **pageCode** ו־**API Key** של החשבון.
- כתובות ה־API המלאות לסביבת הייצור (Production) ולסביבת הבדיקות (Sandbox) עבור createPaymentLink, וגם עבור approveTransaction אם נדרש.

**2. עמוד התשלום**
- עמוד תשלום (pageCode) שתומך בכרטיס אשראי, Apple Pay, Google Pay ו־bit.
- אילו מאמצעי התשלום האלה פעילים אצלנו כרגע? אם חלק מהם לא פעיל, נבקש להפעיל אותו או לקבל הסבר מה נדרש לשם כך.

**3. שליחת קישור התשלום ללקוח ב־SMS**
- נבקש להפעיל שליחת SMS ללקוח דרך ה־API (הפרמטרים `sendingMode=1` ו־`messageText`), כך שהקישור יישלח אוטומטית לנייד של הלקוח.
- האם יש עלות לכל הודעה?
- האם אפשר שהשולח יופיע בשם **VetStation**?

**4. עדכון השרת שלנו על תשלום (Webhook)**
- נבקש לאפשר שליחת `notifyUrl` נפרד לכל קישור תשלום, וגם `invoiceNotifyUrl`. הכתובות נמצאות תחת https://vetstation.net/api/payments/.
- נודה לתיעוד המלא של השדות שנשלחים אלינו אחרי תשלום מוצלח, למשל statusCode, sum, transactionId, transactionToken, asmachta, cField1, ושל מבנה התשובה של createPaymentLink (למשל data.url).
- האם חובה לקרוא ל־approveTransaction אחרי כל תשלום שמתקבל?
- האם נדרש אישור כתובות IP? השרת שלנו מתארח ב־Railway ואין לו כתובת IP קבועה.

**5. התראה לבעל העסק על כל תשלום**
- נבקש שבכל תשלום מוצלח תישלח הודעת **SMS לבעל העסק למספר 058-445-8008**, עם שם המשלם והסכום (וגם התראה באפליקציה/במייל אם אפשר).

**6. קבלות ומע״מ**
- נבקש הפקה אוטומטית של קבלה או חשבונית ללקוח בכל תשלום, ושליחתה ללקוח.
- נבקש לאשר מה סוג העוסק שלנו לפי הרישום בחשבון (עוסק מורשה או עוסק פטור), ואיזה ערך להגדיר בהתאם בשדה vatType (1 או 3).

**7. בדיקה ועלייה לאוויר**
- נבקש פרטי Sandbox כדי לבצע תשלום ניסיון לפני העלייה לאוויר.
- האם נדרש אישור או בדיקה מצדכם לפני מעבר לסביבת הייצור?

תודה רבה על העזרה,
ד״ר חכם אבו הוויג׳
VetStation · חשבון Grow ‏10947818
058-445-8008 · vets.station@gmail.com
https://vetstation.net

---

## English copy (for reference)

**Subject:** API activation for payment links and SMS – VetStation, account 10947818

Hello,

My name is Dr. Hakam Abu Hwaij, owner of **VetStation**, a home-visit veterinary service. Our Grow account number is **10947818**. Phone: **058-445-8008**. Email: **vets.station@gmail.com**.

We are connecting our website's management system (https://vetstation.net) to Grow. We want to send customers payment links directly from it and receive an automatic update when they pay. Please help us with the following:

1. **API access:** enable API permission for creating payment links (createPaymentLink / Light Server). Send our **userId**, **pageCode** and **API key**, and the full Production and Sandbox API addresses for createPaymentLink and approveTransaction (if required).
2. **Payment page:** a pageCode that supports credit card, Apple Pay, Google Pay and bit. Which of these are active on our account? Please activate any that are missing, or tell us what is needed.
3. **SMS to the customer:** enable sending the link by SMS through the API (`sendingMode=1` + `messageText`). Is there a cost per message? Can the sender name show as **VetStation**?
4. **Payment webhook:** allow a separate `notifyUrl` per link, plus `invoiceNotifyUrl` (under https://vetstation.net/api/payments/). Please send full documentation of the fields posted after a successful payment and of the createPaymentLink response. Must approveTransaction be called after every payment? Is IP whitelisting needed? We are hosted on Railway without a fixed IP.
5. **Owner alert:** send an **SMS to the owner at 058-445-8008 for every successful payment**, with the payer's name and amount (plus an app or email alert if possible).
6. **Receipts and VAT:** automatically issue a receipt or invoice to the customer for every payment. Please confirm our business type from the account registration (licensed or exempt dealer) and the matching vatType value (1 or 3).
7. **Testing:** Sandbox details for a test payment before going live. Do you need to review or approve anything before we switch to Production?

Thank you,
Dr. Hakam Abu Hwaij
VetStation · Grow account 10947818
058-445-8008 · vets.station@gmail.com

---

## After Grow replies
- Put the **API key** directly in Railway → VetStation → Variables as `GROW_API_KEY`. Don't paste it in chat.
- Send Claude the rest of the reply: userId, pageCode, API addresses, VAT type, active payment methods, and whether SMS sending and owner alerts are enabled. Claude then sets the remaining variables, deploys, and runs a ₪1 live payment test.
