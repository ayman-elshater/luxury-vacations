/* ===========================================================
   الإعلان الافتتاحي (الإنت्रो)
   بيشتغل أول ما حد يفتح التطبيق، والتطبيق بيحمّل تحته في نفس الوقت.
   فيه زرار «تخطي» ظاهر من أول لحظة، والصوت مقفول في الأول
   (قواعد المتصفح على الموبايل) وفيه زرار لتشغيل الصوت.
   الفيلم مرة واحدة في الجلسة، وبس لو الدخول كان على الرئيسية: بيتقرر من الراوت
   اللي الراوتر نفسه رندر عليه، مش من مؤقّت. الجلسة متعلّمة في sessionStorage،
   فإعادة تحميل الرئيسية مابتشغّلوش تاني، والرجوع للرئيسية من صفحة داخلية في نفس
   الجلسة مابيشغّلوش، والدخول على صفحة داخلية بيخلّي الجلسة كلها من غير فيلم.
   فتح التطبيق من جديد (جلسة جديدة) بيرجّعه مرة واحدة.
   =========================================================== */

(function () {
  function cfg() {
    const c = (typeof CONFIG !== 'undefined' && CONFIG.INTRO) || {};
    return {
      SRC: c.SRC || 'media/intro.mp4',
      POSTER: c.POSTER || 'media/intro-poster.jpg',
      ENABLED: c.ENABLED !== false
    };
  }


  let el = null;
  let closing = false;

  function close(reason) {
    if (!el || closing) return;
    closing = true;
    const node = el;
    el = null;
    node.classList.add('intro-out');
    try { const v = node.querySelector('video'); if (v) { v.pause(); v.removeAttribute('src'); v.load(); } } catch (e) {}
    document.body.style.overflow = '';
    setTimeout(() => { if (node.parentNode) node.parentNode.removeChild(node); }, 320);
  }

  function build() {
    const c = cfg();
    const en = (typeof isEN === 'function') && isEN();
    const wrap = document.createElement('div');
    wrap.className = 'intro';
    wrap.id = 'intro';
    wrap.innerHTML =
      '<video id="introVideo" playsinline webkit-playsinline autoplay preload="auto" poster="' + c.POSTER + '" src="' + c.SRC + '"></video>' +
      '<div class="intro-veil"></div>' +
      '<button class="intro-skip" data-act="intro-skip" aria-label="' + (en ? 'Skip' : 'تخطي') + '">' +
        '<span>' + (en ? 'Skip' : 'تخطي') + '</span>' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
      '</button>' +
      '<div class="intro-brand"><span class="intro-logo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 16c2.5-2 4.5-2 7 0s4.5 2 7 0 3-1.5 4-1"/><path d="M3 20c2.5-2 4.5-2 7 0s4.5 2 7 0 3-1.5 4-1"/><circle cx="17" cy="6" r="2.2"/></svg></span>' +
        '<span class="intro-name goldshine">Luxury Vacations</span></div>' +
      '<button class="intro-sound" data-act="intro-sound" aria-label="' + (en ? 'Sound on' : 'تشغيل الصوت') + '">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h3l5 4V5L7 9H4z"/><path d="M16 8.5a5 5 0 010 7"/><path d="M18.5 6a8.5 8.5 0 010 12"/></svg>' +
        '<span>' + (en ? 'Sound on' : 'تشغيل الصوت') + '</span></button>' +
      '<button class="intro-play" data-act="intro-play" hidden aria-label="' + (en ? 'Play' : 'تشغيل') + '">' +
        '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></button>' +
      '<div class="intro-bar"><div class="intro-prog" id="introProg"></div></div>';
    document.body.appendChild(wrap);
    document.body.style.overflow = 'hidden';
    return wrap;
  }

  function start(node) {
    const v = node.querySelector('video');
    const playBtn = node.querySelector('.intro-play');
    const prog = node.querySelector('.intro-prog');
    let started = false;

    /* الصوت مفتوح من أول لحظة لو المتصفح سمح. لو رفض (سياسة التشغيل التلقائي
       بالصوت في سفاري والموبايل)، بنكمّل بنفس الفيلم مكتوم من غير ما نوقف أو نعيد،
       وزرار الصوت يفضل ظاهر عشان لمسة واحدة تشغّله. لو حتى المكتوم اترفض،
       بنعرض زرار تشغيل كبير — ومش بنسيب شاشة سودة ولا فريم واقف. */
    const begin = () => {
      v.muted = false;
      const first = v.play();
      if (!first || typeof first.catch !== 'function') { started = true; soundBtn(true); return; }
      first.then(() => { started = true; soundBtn(true); }).catch(() => {
        v.muted = true;
        soundBtn(false);
        const second = v.play();
        if (!second || typeof second.catch !== 'function') { started = true; return; }
        second.then(() => { started = true; }).catch(() => { showPlay(); });
      });
    };
    const soundBtn = (on) => {
      const b = node.querySelector('.intro-sound');
      if (!b) return;
      b.classList.toggle('on', on);
      const lbl = b.querySelector('span');
      const en = (typeof isEN === 'function') && isEN();
      if (lbl) lbl.textContent = on ? (en ? 'Mute' : 'كتم الصوت') : (en ? 'Sound on' : 'تشغيل الصوت');
    };
    const showPlay = () => { if (playBtn && !closing) playBtn.hidden = false; };

    v.addEventListener('playing', () => {
      started = true;
      if (playBtn) playBtn.hidden = true;
    });
    v.addEventListener('timeupdate', () => {
      const d = v.duration || 0;
      if (prog && d) prog.style.width = Math.min(100, (v.currentTime / d) * 100) + '%';
    });
    v.addEventListener('ended', () => close('ended'));
    v.addEventListener('error', () => close('error'));
    /* لو المتصفح رفض التشغيل التلقائي (وضع توفير الطاقة على الآيفون مثلًا)
       أو قال إنه بدأ وهو واقف، نعرض زرار تشغيل كبير بعد ٣ ثواني — عشان مايبقاش
       فيه فيديو ساكت من غير ما حد يعرف يشغّله */
    setTimeout(() => {
      if (closing) return;
      if (!started || v.paused || v.currentTime < 0.3) showPlay();
    }, 3000);

    begin();
  }

  const ACTIONS_EXTRA = {
    'intro-skip': function () { close(); },
    'intro-play': function () {
      if (!el) return;
      const v = el.querySelector('video');
      const b = el.querySelector('.intro-play');
      if (b) b.hidden = true;
      try { const p = v.play(); if (p && p.catch) p.catch(() => { if (b) b.hidden = false; }); } catch (e) {}
    },
    'intro-sound': function (t) {
      if (!el) return;
      const v = el.querySelector('video');
      const on = !v.muted;
      v.muted = on;
      t.classList.toggle('on', !on);
      const lbl = t.querySelector('span');
      const en = (typeof isEN === 'function') && isEN();
      if (lbl) lbl.textContent = on ? (en ? 'Sound on' : 'تشغيل الصوت') : (en ? 'Mute' : 'كتم الصوت');
    }
  };

  /* ---------- قرار الراوت: مصدر واحد، ولا يوجد شيء بتسبق الراوتر ---------- */
  /* مسار الصفحة: لو التطبيق اتفتح على رابط مباشر بمسار (مش الجذر) يبقى صفحة داخلية */
  const pathIsHome = () => /(\/|\/index\.html?)$/.test(String(location.pathname || '/'));
  /* الراوت اللي الراوتر هيستخدمه فعلًا: من الـhash، وبالدالة اللي في core.js لو موجودة */
  const resolvedRoute = () => {
    if (!pathIsHome()) return 'path';
    if (typeof window.currentRoute === 'function') { try { return window.currentRoute(); } catch (e) {} }
    const raw = (location.hash || '').replace(/^#\/?/, '');
    return raw.split('/').filter(Boolean)[0] || 'home';
  };

  window.Intro = {
    show: function () {
      const c = cfg();
      if (!c.ENABLED) return;
      if (el) return;
      /* الفيلم للرئيسية بس: أي نداء من أي مكان على راوت تاني بيترفض من هنا */
      if (resolvedRoute() !== 'home') return;
      closing = false;
      el = build();
      requestAnimationFrame(() => el && el.classList.add('intro-in'));
      start(el);
    },
    close: close
  };

  /* الأزرار بتتسجّل في نفس نظام الأكشنز بتاع التطبيق */
  const wire = () => {
    if (typeof ACTIONS === 'undefined') return;
    Object.keys(ACTIONS_EXTRA).forEach((k) => { ACTIONS[k] = ACTIONS_EXTRA[k]; });
    window.removeEventListener('lv-ready', wire);
  };
  wire();
  window.addEventListener('lv-ready', wire);

  /* التشغيل: قرار واحد في بداية الجلسة، على الراوت اللي الراوتر نفسه رندر عليه.
     - الدخول على الرئيسية → الفيلم بيشتغل مرة واحدة، والجلسة بتتعلم.
     - الدخول على أي صفحة تانية → لا يوجد فيلم في الجلسة كلها (والرجوع للرئيسية بعدها ساكت).
     - إعادة تحميل أي صفحة، والرئيسية منها، مابتشغّلوش: الجلسة متعلّمة من أول دخول. */
  const SESSION_KEY = 'lv_intro_entry';
  const entrySeen = () => { try { return sessionStorage.getItem(SESSION_KEY) === '1'; } catch (e) { return false; } };
  const markEntry = () => { try { sessionStorage.setItem(SESSION_KEY, '1'); } catch (e) {} };
  let entryDecided = false;

  const decideEntry = () => {
    if (entryDecided) return;
    entryDecided = true;
    if (entrySeen()) return;
    markEntry();
    if (resolvedRoute() !== 'home') return;
    const appEl = document.getElementById('app');
    const shown = appEl ? appEl.getAttribute('data-route') : '';
    if (shown && shown !== 'home') return;
    if (document.getElementById('intro')) return;
    Intro.show();
  };

  window.addEventListener('lv-route', (e) => {
    const name = (e && e.detail && e.detail.name) || '';
    if (!entryDecided) { decideEntry(); return; }
    if (name && name !== 'home' && el) close('route');
  });

  /* احتياطي لو الراوتر ما بعتش إشارة (خطأ في الرندر مثلًا): نفس الشروط بالظبط */
  const fallback = () => setTimeout(() => { try { decideEntry(); } catch (e) {} }, 500);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fallback);
  else fallback();

  /* لو حد اتنقّل لصفحة داخلية والفيلم شغّال، بيتشال فورًا */
  const guard = () => { try { if (resolvedRoute() !== 'home' && el) close('route'); } catch (e) {} };
  window.addEventListener('hashchange', guard);
  window.addEventListener('popstate', guard);
  window.addEventListener('pageshow', (e) => { try { if (e && e.persisted) guard(); } catch (e2) {} });

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
})();
