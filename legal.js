/* ===========================================================
   الصفحات القانونية والمساعدة: الخصوصية، الشروط، الدعم
   النص عربي وإنجليزي، والاختيار بيتم حسب اللغة الحالية.
   =========================================================== */

const APP_VERSION = '1.0';
const APP_BUILD = (typeof CONFIG !== 'undefined' && CONFIG.BUILD) ? CONFIG.BUILD : 'v196';
const CONTACT_EMAIL = (typeof CONFIG !== 'undefined' && CONFIG.CONTACT_EMAIL) ? CONFIG.CONTACT_EMAIL : 'Elshaterayman@hotmail.com';
const NOTIF_KEY = 'sahely_notifs';
const notifOn = () => { try { return localStorage.getItem(NOTIF_KEY) !== '0'; } catch (e) { return true; } };

function lg(ar, en) { return (typeof isEN === 'function' && isEN()) ? en : ar; }

function legalHead(title, sub) {
  return `<h2 style="font-size:19px;margin-bottom:4px">${esc(title)}</h2>
    <p class="small muted" style="margin-bottom:10px;line-height:1.8">${sub}</p>`;
}
function legalSection(title, body) {
  return `<div class="card pad" style="margin-top:10px">
    <h3 style="font-size:14.5px;margin-bottom:6px">${esc(title)}</h3>
    <div class="small" style="line-height:1.95">${body}</div>
  </div>`;
}
function legalDraft() {
  return `<div class="card pad" style="margin-top:12px;border:1px dashed var(--warn)">
    <div class="small" style="line-height:1.85;color:var(--warn);font-weight:700">
      ${esc(lg('مسودة — هذا النص يحتاج مراجعة قانونية قبل النشر على App Store أو Google Play.',
                'Draft — this text needs a legal review before publishing on the App Store or Google Play.'))}
    </div>
  </div>`;
}
function legalUpdated() {
  return `<p class="tiny muted" style="text-align:center;margin-top:14px">${esc(lg('آخر تحديث: ٢٤ ديسمبر ٢٠٢٦', 'Last updated: 24 December 2026'))}</p>`;
}

/* ---------- سياسة الخصوصية ---------- */
VIEWS.privacy = function () {
  const html = shell(`
    ${legalHead(lg('سياسة الخصوصية', 'Privacy Policy'),
      lg('ما البيانات التي نجمعها، ولماذا، وأين تُخزَّن، ومن يراها، وما حقوقك عليها.',
         'What we collect, why, where it is stored, who can see it, and what rights you have over it.'))}

    ${legalSection(lg('١) البيانات التي نجمعها', '1) What we collect'), lg(`
      <ul style="padding-inline-start:18px;margin:0">
        <li><b>بيانات الحساب:</b> الاسم، رقم الموبايل، وكلمة المرور.</li>
        <li><b>التحقق من الهوية:</b> صور بطاقة الرقم القومي — الوش والضهر، كل واحد لوحده.</li>
        <li><b>بيانات الحجز:</b> الوحدة، تواريخ الوصول والمغادرة، عدد الليالي والنزلاء، والمبالغ وحالة الحجز.</li>
        <li><b>بيانات المالك:</b> بيانات الوحدة وصورها وسعر الليلة، ورقم إنستاباي اللي بيستلم عليه.</li>
        <li><b>بيانات بتكتبها بنفسك:</b> أي رسائل أو ملاحظات بتكتبها في المحادثة أو في نماذج التطبيق.</li>
      </ul>`, `
      <ul style="padding-inline-start:18px;margin:0">
        <li><b>Account data:</b> name, mobile number and password.</li>
        <li><b>Identity check:</b> photos of your national ID card — front and back, each uploaded separately.</li>
        <li><b>Booking data:</b> the unit, arrival and departure dates, nights and guests, amounts and booking status.</li>
        <li><b>Owner data:</b> the unit details and photos, the nightly price, and the InstaPay number used to receive money.</li>
        <li><b>What you write yourself:</b> any message or note you type in the chat or in the app's forms.</li>
      </ul>`))}

    ${legalSection(lg('٢) لماذا نجمعها', '2) Why we collect it'), lg(`
      <ul style="padding-inline-start:18px;margin:0">
        <li>تنفيذ الحجز من أوله لآخره، وحساب الجدية والمصاريف والضمان.</li>
        <li>التحقق من هوية المالك والمستأجر قبل أي تعامل.</li>
        <li>التواصل معاك بخصوص حجزك أو وحدتك.</li>
        <li>الالتزام بالمتطلبات القانونية والمحاسبية.</li>
      </ul>`, `
      <ul style="padding-inline-start:18px;margin:0">
        <li>To run a booking end to end, and to work out the deposit, fees and guarantee.</li>
        <li>To verify the identity of the owner and the renter before any deal.</li>
        <li>To contact you about your booking or your unit.</li>
        <li>To meet legal and accounting requirements.</li>
      </ul>`))}

    ${legalSection(lg('٣) أين تُخزَّن', '3) Where it is stored'), lg(`
      <p style="margin:0 0 6px"><b>في النسخة التجريبية الحالية:</b> البيانات بتتخزن على جهازك في متصفحك، وصور بطاقة الرقم القومي كذلك. لا توجد بيانات حقيقية مطلوبة، والنسخة دي للعرض والتجربة.</p>
      <p style="margin:0"><b>في التشغيل الحقيقي:</b> البيانات بتتخزن في قاعدة بيانات التطبيق على سيرفر الاستضافة، وصور بطاقة الرقم القومي في مساحة تخزين خاصة مش متاحة للعامة ولا لمحركات البحث.</p>`, `
      <p style="margin:0 0 6px"><b>In this demo version:</b> the data is stored on your own device, inside your browser — including the national ID photos. No real data is required; this version is for showing and trying the app.</p>
      <p style="margin:0"><b>In real operation:</b> the data is stored in the app's database on our hosting server, and the national ID photos in a private storage area that is not public and not indexed by search engines.</p>`))}

    ${legalSection(lg('٤) من يراها', '4) Who can see it'), lg(`
      <ul style="padding-inline-start:18px;margin:0">
        <li><b>إنت</b> — تقدر تشوف بياناتك في صفحة «حسابي».</li>
        <li><b>الطرف الآخر في الحجز</b> — باحتى اللي الحجز محتاجه بس: الاسم ورقم الموبايل وبيانات الوحدة.</li>
        <li><b>إدارة التطبيق</b> — للتحقق من الهوية ومتابعة الحجوزات وحل أي خلاف.</li>
      </ul>
      <p style="margin:6px 0 0"><b>مش بنبيع بياناتك، ومش بنشاركها مع معلنين أو أطراف تالتة لأغراض تسويقية.</b></p>`, `
      <ul style="padding-inline-start:18px;margin:0">
        <li><b>You</b> — your data is shown to you on the “Account” page.</li>
        <li><b>The other party to the booking</b> — only what the booking needs: name, mobile number and the unit details.</li>
        <li><b>The app's administration</b> — for identity checks, following bookings and settling any dispute.</li>
      </ul>
      <p style="margin:6px 0 0"><b>We do not sell your data, and we do not share it with advertisers or third parties for marketing.</b></p>`))}

    ${legalSection(lg('٥) مدة الاحتفاظ والحذف', '5) How long we keep it, and deletion'), lg(`
      <p style="margin:0 0 6px">بنحتفظ ببياناتك طول ما حسابك شغال. تقدر تطلب حذف حسابك وبياناتك في أي وقت على الإيميل اللي تحت، وبننفذ الطلب في مدة معقولة — ما عدا البيانات اللي القانون بيلزمنا نحتفظ بيها، زي سجلات الحجوزات والمبالغ.</p>
      <p style="margin:0">في النسخة التجريبية: زرار «إعادة ضبط البيانات التجريبية» في «حسابي» بيمسح كل شيء على جهازك ويرجّع الديمو زي أول مرة.</p>`, `
      <p style="margin:0 0 6px">We keep your data for as long as your account is active. You can ask us to delete your account and data at any time using the email below, and we carry that out within a reasonable period — except for what the law requires us to keep, such as booking and payment records.</p>
      <p style="margin:0">In the demo: the “Reset demo data” button on the Account page wipes everything on your device and puts the demo back as it was.</p>`))}

    ${legalSection(lg('٦) حقوقك', '6) Your rights'), lg(`
      <ul style="padding-inline-start:18px;margin:0">
        <li>تعرف إيه البيانات اللي عندنا عنك.</li>
        <li>تطلب تصحيح أي بيانات غلط.</li>
        <li>تطلب حذف حسابك وبياناتك.</li>
        <li>تسأل عن أي شيء تخص بياناتك على الإيميل اللي تحت.</li>
      </ul>`, `
      <ul style="padding-inline-start:18px;margin:0">
        <li>Know what data we hold about you.</li>
        <li>Ask us to correct anything that is wrong.</li>
        <li>Ask us to delete your account and data.</li>
        <li>Ask any question about your data using the email below.</li>
      </ul>`))}

    ${legalSection(lg('٧) الأمان', '7) Security'), lg(`
      <ul style="padding-inline-start:18px;margin:0">
        <li>الوصول لصور بطاقة الرقم القومي مقصور على صاحب الحساب وإدارة التطبيق.</li>
        <li>الصور مش بتتسجل في سجلات التشغيل (logs).</li>
        <li>الاتصال بالموقع مشفّر (HTTPS).</li>
        <li>كلمة المرور مسؤوليتك إنت — متشاركهاش مع حد، وتقدر تغيّرها من «حسابي».</li>
      </ul>`, `
      <ul style="padding-inline-start:18px;margin:0">
        <li>Access to the national ID photos is limited to the account holder and the app's administration.</li>
        <li>The photos are not written into the app's logs.</li>
        <li>The connection to the site is encrypted (HTTPS).</li>
        <li>Your password is your responsibility — do not share it, and you can change it from the Account page.</li>
      </ul>`))}

    ${legalSection(lg('٨) الأطفال', '8) Children'), lg(
      '<p style="margin:0">الخدمة غير موجهة لمن هم دون ١٨ سنة، ولا نجمع بياناتهم عن قصد.</p>',
      '<p style="margin:0">The service is not intended for anyone under 18, and we do not knowingly collect their data.</p>'))}

    ${legalSection(lg('٩) التغييرات على السياسة', '9) Changes to this policy'), lg(
      '<p style="margin:0">أي تعديل ننشره في هذه الصفحة ونحدّث تاريخ آخر تحديث أعلاه. وإذا كان التغيير جوهريًا، نُبلّغك في التطبيق.</p>',
      '<p style="margin:0">Any change is published on this page with an updated date above. If the change is significant, we tell you inside the app.</p>'))}

    ${legalSection(lg('١٠) التواصل', '10) Contact'), lg(
      `<p style="margin:0">لأي سؤال عن الخصوصية أو لطلب حذف بياناتك:<br><b dir="ltr">${esc(CONTACT_EMAIL)}</b></p>`,
      `<p style="margin:0">For any privacy question, or to ask for your data to be deleted:<br><b dir="ltr">${esc(CONTACT_EMAIL)}</b></p>`))}

    ${legalDraft()}
    ${legalUpdated()}
    <a class="btn block" style="margin-top:12px" href="#/account">${esc(lg('رجوع لحسابي', 'Back to account'))}</a>
  `, { back: true, title: lg('سياسة الخصوصية', 'Privacy Policy') });
  return { html, title: lg('سياسة الخصوصية', 'Privacy Policy') };
};

/* ---------- الشروط والأحكام ---------- */
VIEWS.terms = function () {
  const policyLink = `<a href="#/policy" style="font-weight:800;color:var(--sea-500)">${esc(lg('سياسة الحجز والإلغاء', 'Booking and cancellation policy'))}</a>`;
  const html = shell(`
    ${legalHead(lg('الشروط والأحكام', 'Terms and Conditions'),
      lg('قواعد استخدام التطبيق والحجز عليه. الأرقام والتفاصيل المالية موجودة في سياسة الحجز والإلغاء ولا نكررها هنا.',
         'The rules for using the app and booking through it. The figures and money details live in the booking and cancellation policy, and are not repeated here.'))}

    ${legalSection(lg('١) قبول الشروط', '1) Accepting these terms'), lg(
      '<p style="margin:0">استخدامك للتطبيق معناه إنك موافق على الشروط دي. إذا لم توافق، فلا تستخدم التطبيق.</p>',
      '<p style="margin:0">By using the app you agree to these terms. If you do not agree, please do not use the app.</p>'))}

    ${legalSection(lg('٢) الحساب وبياناتك', '2) Your account and your details'), lg(`
      <ul style="padding-inline-start:18px;margin:0">
        <li>لازم تسجّل بيانات صحيحة وحديثة، وتحدّثها لو اتغيرت.</li>
        <li>إنت مسؤول عن سرية كلمة المرور وعن كل اللي بيتم من حسابك.</li>
        <li>ممنوع تعمل أكتر من حساب لشخص واحد للتحايل على الحدود أو التقييمات.</li>
      </ul>`, `
      <ul style="padding-inline-start:18px;margin:0">
        <li>You must register correct, current details, and keep them up to date.</li>
        <li>You are responsible for keeping your password private and for everything done from your account.</li>
        <li>You may not run more than one account for one person to get around limits or reviews.</li>
      </ul>`))}

    ${legalSection(lg('٣) الحجز والدفع', '3) Booking and payment'), lg(`
      <p style="margin:0 0 6px">الحجز بيتم بدفع جدية الحجز، وبعدها تأكيد المالك وسداد الضمان، وبيتحوّل المبلغ للمالك بعد تأكيد الاستلام. جدية الحجز بتحسب قيمة ليلة + ١٠٪ مصاريف إدارية للتطبيق، <b>والمصاريف الإدارية غير مستردة في أي حال من الأحوال</b>.</p>
      <p style="margin:0">كل الأرقام وخطوات السداد والمواعيد موجودة في ${policyLink}.</p>`, `
      <p style="margin:0 0 6px">A booking starts with the booking deposit, then the owner's confirmation and the guarantee payment; the money goes to the owner after you confirm handover. The deposit is one night's price + a 10% admin fee for the app, <b>and the admin fee is never refundable</b>.</p>
      <p style="margin:0">All the figures, payment steps and timings are in the ${policyLink}.</p>`))}

    ${legalSection(lg('٤) الإلغاء', '4) Cancellation'), lg(
      `<p style="margin:0">قواعد الإلغاء (إلغاء المستأجر، إلغاء المالك، ومهلة تأكيد المالك ٢٤ ساعة) موجودة بالتفصيل في ${policyLink}.</p>`,
      `<p style="margin:0">The cancellation rules (renter cancels, owner cancels, and the owner's 24-hour confirmation window) are set out in the ${policyLink}.</p>`))}

    ${legalSection(lg('٥) التزامات المالك', "5) The owner's obligations"), lg(`
      <ul style="padding-inline-start:18px;margin:0">
        <li>ينشر بيانات وصور حقيقية للوحدة، وسعر صحيح.</li>
        <li>يأكد أو يرفض الحجز خلال المهلة المحددة.</li>
        <li>يسدد الضمان المطلوب قبل استقبال المستأجر.</li>
        <li>يسلّم الوحدة في التواريخ المؤكدة وبنفس المواصفات المعلنة.</li>
        <li>يستلم مستحقاته على رقم إنستاباي المسجّل باسمه.</li>
      </ul>`, `
      <ul style="padding-inline-start:18px;margin:0">
        <li>Publish real details and photos of the unit, and a correct price.</li>
        <li>Confirm or decline a booking within the stated window.</li>
        <li>Pay the required guarantee before hosting a renter.</li>
        <li>Hand over the unit on the confirmed dates and to the standard advertised.</li>
        <li>Receive their money on the InstaPay number registered in their name.</li>
      </ul>`))}

    ${legalSection(lg('٦) التزامات المستأجر', "6) The renter's obligations"), lg(`
      <ul style="padding-inline-start:18px;margin:0">
        <li>بيانات صحيحة، وصور بطاقة رقم قومي سارية وخاصة بيه.</li>
        <li>المحافظة على الوحدة ومحتوياتها، وتعويض أي تلف سببه هو.</li>
        <li>الالتزام بقواعد القرية والوحدة ومواعيد الهدوء.</li>
        <li>عدم تجاوز عدد النزلاء المعلن، وعدم تأجير الوحدة من الباطن.</li>
      </ul>`, `
      <ul style="padding-inline-start:18px;margin:0">
        <li>Correct details, and photos of a valid national ID card that is their own.</li>
        <li>Look after the unit and its contents, and pay for any damage they cause.</li>
        <li>Follow the village's and the unit's rules and quiet hours.</li>
        <li>Not exceed the stated number of guests, and not sublet the unit.</li>
      </ul>`))}

    ${legalSection(lg('٧) سلوك المستخدم', '7) User conduct'), lg(`
      <p style="margin:0">ممنوع: أي محتوى كاذب أو مضلل، أو صور مش من حقك، أو إساءة لأي شخص، أو محاولة اختراق التطبيق أو تعطيله، أو استخدام التطبيق في أي غرض غير قانوني.</p>`,
      `<p style="margin:0">Not allowed: false or misleading content, photos you do not have the right to use, abuse of any person, attempts to break into or disrupt the app, or using the app for any unlawful purpose.</p>`))}

    ${legalSection(lg('٨) تعليق الحساب', '8) Suspending an account'), lg(
      '<p style="margin:0">يحق لإدارة التطبيق تعليق أو إغلاق أي حساب يخالف الشروط، أو يحتوي بيانات غير صحيحة، أو عليه شكوى جدية — مع إبلاغ صاحب الحساب بالسبب.</p>',
      '<p style="margin:0">The app\'s administration may suspend or close any account that breaks these terms, carries false details, or is the subject of a serious complaint — and will tell the account holder why.</p>'))}

    ${legalSection(lg('٩) حدود المسؤولية', '9) Limits of responsibility'), lg(`
      <p style="margin:0 0 6px">التطبيق وسيط بين المالك والمستأجر، ومش طرف في العلاقة بينهم، ومش مسؤول عن أي اتفاق خارج التطبيق.</p>
      <p style="margin:0">النسخة الحالية تجريبية: البيانات وهمية، وكل خطوات الدفع محاكاة، ولا يوجد أي مبالغ بتتحرك فعلًا.</p>`, `
      <p style="margin:0 0 6px">The app is an intermediary between the owner and the renter, is not a party to their relationship, and is not responsible for any agreement made outside the app.</p>
      <p style="margin:0">This version is a demo: the data is sample data, every payment step is a simulation, and no money actually moves.</p>`))}

    ${legalSection(lg('١٠) التعديلات', '10) Changes'), lg(
      '<p style="margin:0">نحدّث الشروط من وقت لآخر، ويسري التعديل من تاريخ نشره على هذه الصفحة.</p>',
      '<p style="margin:0">We update these terms from time to time, and a change applies from the date it is published on this page.</p>'))}

    ${legalSection(lg('١١) القانون والتواصل', '11) Law and contact'), lg(
      `<p style="margin:0">تخضع هذه الشروط لقوانين مصر. لأي سؤال:<br><b dir="ltr">${esc(CONTACT_EMAIL)}</b></p>`,
      `<p style="margin:0">These terms are governed by the laws of Egypt. For any question:<br><b dir="ltr">${esc(CONTACT_EMAIL)}</b></p>`))}

    ${legalDraft()}
    ${legalUpdated()}
    <a class="btn block" style="margin-top:12px" href="#/account">${esc(lg('رجوع لحسابي', 'Back to account'))}</a>
  `, { back: true, title: lg('الشروط والأحكام', 'Terms and Conditions') });
  return { html, title: lg('الشروط والأحكام', 'Terms and Conditions') };
};

/* ---------- مساعدة ودعم ---------- */
VIEWS.help = function () {
  const mailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(lg('مساعدة في تطبيق Luxury Vacations', 'Help with the Luxury Vacations app'))}`;
  const html = shell(`
    ${legalHead(lg('مساعدة ودعم', 'Help and support'),
      lg('إذا واجهت مشكلة في حجز، أو في حسابك، أو في وحدة تملكها — راسلنا على البريد الإلكتروني وسنرد عليك.',
         'If something goes wrong with a booking, your account or your unit — email us and we will come back to you.'))}

    <div class="card pad" style="margin-top:10px">
      <h3 style="font-size:14.5px;margin-bottom:6px">${esc(lg('الإيميل', 'Email'))}</h3>
      <p class="small" style="margin:0 0 10px;line-height:1.9" dir="ltr"><b>${esc(CONTACT_EMAIL)}</b></p>
      <a class="btn block" href="${mailto}">${esc(lg('راسلنا بالإيميل', 'Email us'))}</a>
      <p class="tiny muted" style="margin-top:8px">${esc(lg('بنرد عادة خلال ٢٤ ساعة في أيام العمل.', 'We usually reply within 24 hours on working days.'))}</p>
    </div>

    ${legalSection(lg('اكتب إيه في الإيميل', 'What to include in the email'), lg(`
      <ul style="padding-inline-start:18px;margin:0">
        <li>رقم الحجز لو المشكلة في حجز (زي BK-1401).</li>
        <li>رقم الموبايل اللي مسجّل بيه في التطبيق.</li>
        <li>وصف قصير للمشكلة، وصورة شاشة لو ينفع.</li>
      </ul>`, `
      <ul style="padding-inline-start:18px;margin:0">
        <li>The booking number if the problem is about a booking (for example BK-1401).</li>
        <li>The mobile number registered in the app.</li>
        <li>A short description of the problem, and a screenshot if you can.</li>
      </ul>`))}

    ${legalSection(lg('أسئلة متكررة', 'Common questions'), lg(`
      <ul style="padding-inline-start:18px;margin:0">
        <li><b>الجدية بتُسترد؟</b> جدية الحجز مش بتُسترد لو إنت اللي ألغيت، والمصاريف الإدارية ١٠٪ غير مستردة في أي حال. التفاصيل في سياسة الحجز والإلغاء.</li>
        <li><b>المالك ما ردش؟</b> لو المالك ما أكدش خلال ٢٤ ساعة، الحجز بيتلغي ويُسترد لك المبلغ كامل بما فيه المصاريف الإدارية.</li>
        <li><b>أرفع صورة البطاقة تاني؟</b> من «حسابي» ← «بطاقة الرقم القومي».</li>
      </ul>`, `
      <ul style="padding-inline-start:18px;margin:0">
        <li><b>Is the deposit refundable?</b> If you cancel, the deposit is not returned, and the 10% admin fee is never refundable. The details are in the booking and cancellation policy.</li>
        <li><b>The owner did not reply?</b> If the owner does not confirm within 24 hours, the booking is cancelled and you get everything back, including the admin fee.</li>
        <li><b>Upload my ID again?</b> From Account → “National ID card”.</li>
      </ul>`))}

    <div class="stack" style="margin-top:12px">
      <a class="card pad row between" href="#/policy" style="color:inherit"><span style="font-weight:800">${esc(lg('سياسة الحجز والإلغاء', 'Booking and cancellation policy'))}</span><span class="muted">›</span></a>
      <a class="card pad row between" href="#/privacy" style="color:inherit"><span style="font-weight:800">${esc(lg('سياسة الخصوصية', 'Privacy Policy'))}</span><span class="muted">›</span></a>
      <a class="card pad row between" href="#/terms" style="color:inherit"><span style="font-weight:800">${esc(lg('الشروط والأحكام', 'Terms and Conditions'))}</span><span class="muted">›</span></a>
    </div>

    <a class="btn block" style="margin-top:12px" href="#/account">${esc(lg('رجوع لحسابي', 'Back to account'))}</a>
  `, { back: true, title: lg('مساعدة ودعم', 'Help and support') });
  return { html, title: lg('مساعدة ودعم', 'Help and support') };
};

/* ---------- تشغيل/إيقاف الإشعارات ---------- */
ACTIONS['toggle-notifs'] = function () {
  const next = !notifOn();
  try { localStorage.setItem(NOTIF_KEY, next ? '1' : '0'); } catch (e) {}
  toast(next ? lg('تم تشغيل الإشعارات', 'Notifications turned on') : lg('تم إيقاف الإشعارات', 'Notifications turned off'));
  render();
};
