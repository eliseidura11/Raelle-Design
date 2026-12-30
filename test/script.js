// Un singur fișier pentru tot site-ul. Fiecare bloc pornește doar dacă elementul lui există pe pagină.
// Fără JavaScript sau cu mișcare redusă, tot conținutul rămâne vizibil și toate linkurile funcționează.

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const motion = document.documentElement.classList.contains('motion');
const EMAIL = 'raelleinteriordesign@gmail.com';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const span = (v, a, b) => clamp((v - a) / (b - a)); // unde se află v între a și b, de la 0 la 1

// ---------- DERULARE LINĂ (doar cu mouse sau trackpad; pe telefon rămâne cea nativă) ----------
const lenis = motion && window.Lenis
  ? new Lenis({ autoRaf: false, lerp: 0.085, anchors: true, prevent: (el) => el.closest?.('.booking') })
  : null;

// ================================================================
// MIȘCAREA
// Fiecare element animat înregistrează aici o funcție care îl desenează pentru poziția curentă a paginii.
// Pozițiile se măsoară o singură dată (și la redimensionare); la derulare nu se mai citește nimic din pagină.
// ================================================================
if (motion) {
  const acts = [];
  let vw = 0;
  let vh = 0;
  let dirty = true;
  let px = 0; // poziția cursorului față de centrul ecranului, de la -1 la 1, cu întârziere
  let py = 0;
  let tx = 0;
  let ty = 0;
  let until = 0; // până la acest moment desenăm fiecare cadru, chiar dacă nu se derulează nimic

  const act = (el, draw) => acts.push({ el, draw, top: 0, h: 0, live: true });

  // ---------- Intrarea: ușile se deschid și intri în bucătărie ----------
  const entry = $('.entry');
  if (entry) {
    const mark = $('.wordmark', entry);
    const arrive = $('.arrive', entry);
    const corners = $$('.l,.r', entry);
    let scene = null;
    let start = 0;
    entry.classList.add('is-live');
    (window.Intrare ? Intrare($('canvas', entry)) : Promise.reject()).then((s) => {
      if (!s) throw new Error('fără WebGL');
      scene = s;
      start = performance.now();
      until = start + 3200;
      dirty = true;
    }).catch(() => {
      // fără 3D: rămâne imaginea cu ușile întredeschise, iar textul stă sub ea
      entry.classList.remove('is-live');
      entry.classList.add('no-3d');
      arrive.removeAttribute('style'); // altfel butoanele rămân ascunse
      measure();
    });
    act(entry, (y, a) => {
      const p = clamp(y / (a.h - vh));
      scene?.draw(p, clamp((performance.now() - start) / 2800), px, py);
      if (!entry.classList.contains('is-live')) return;
      mark.style.opacity = 1 - span(p, 0.2, 0.4);
      mark.style.transform = `scale(${1 + 0.35 * span(p, 0, 0.5) ** 2})`;
      corners.forEach((c) => { c.style.opacity = 1 - span(p, 0.03, 0.14); });
      const here = span(p, 0.68, 0.84);
      arrive.style.opacity = here;
      arrive.style.visibility = here > 0 ? 'visible' : 'hidden';
      arrive.style.transform = `translateY(${(1 - here) * 26}px)`;
    });
    addEventListener('resize', () => scene?.resize());
  }

  // ---------- Fotografiile se mișcă ușor în ramele lor ----------
  $$('.pic').forEach((el) => {
    const img = $('img', el);
    act(el, (y, a) => {
      const d = clamp((a.h / 2 - y - vh / 2) / ((vh + a.h) / 2), -1, 1);
      img.style.transform = `translateY(${d * -6}%) scale(1.14)`;
    });
  });

  // ---------- Fotografiile mici plutesc puțin mai repede decât pagina ----------
  $$('.drift').forEach((el) => {
    act(el, (y, a) => {
      const d = clamp((a.h / 2 - y - vh / 2) / vh, -1, 1);
      el.style.transform = `translateY(${d * (vw > 900 ? 70 : 24)}px)`;
    });
  });

  // ---------- Bucla ----------
  const measure = () => {
    vw = document.documentElement.clientWidth;
    vh = innerHeight;
    acts.forEach((a) => {
      const own = a.el.classList.contains('drift') ? a.el.style.transform : null;
      if (own !== null) a.el.style.transform = '';
      const r = a.el.getBoundingClientRect();
      a.top = r.top + scrollY;
      a.h = r.height;
      a.live = true;
      if (own !== null) a.el.style.transform = own;
    });
    dirty = true;
  };
  let last = -1;
  const frame = (time) => {
    lenis?.raf(time);
    px += (tx - px) * 0.05;
    py += (ty - py) * 0.05;
    const y = scrollY;
    const pointer = Math.abs(tx - px) + Math.abs(ty - py) > 0.002;
    if (y !== last || pointer || dirty || time < until) {
      dirty = false;
      acts.forEach((a) => {
        const on = y > a.top - vh * 1.2 && y < a.top + a.h + vh * 0.2;
        if (on || a.live) a.draw(y - a.top, a); // încă o desenare după ieșire, ca să rămână la capăt
        a.live = on;
      });
      last = y;
    }
    requestAnimationFrame(frame);
  };
  measure();
  requestAnimationFrame(frame);
  addEventListener('resize', measure);
  addEventListener('load', measure);
  document.fonts?.ready.then(measure);
  new ResizeObserver(measure).observe($('main'));
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    addEventListener('pointermove', (e) => {
      tx = (e.clientX / vw) * 2 - 1;
      ty = (e.clientY / vh) * 2 - 1;
    }, { passive: true });
  }
}

// ---------- ANTET ȘI MENIU ----------
{
  const bar = $('.bar');
  const btn = $('.menu-btn');
  const entry = $('.entry');
  let last = scrollY;

  const update = () => {
    const y = scrollY;
    if (entry) {
      bar.classList.toggle('is-entry', y < entry.offsetHeight - innerHeight * 1.4); // logo-ul mare e deja pe ecran
      bar.classList.toggle('at-door', y < entry.offsetHeight - innerHeight);        // antet transparent peste scenă
    }
    if (Math.abs(y - last) < 6 && y > 6) return;
    bar.classList.toggle('is-away', y > last && y > 60 && !bar.classList.contains('is-open'));
    last = y;
  };
  addEventListener('scroll', update, { passive: true });
  update();

  const setMenu = (open) => {
    bar.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', open);
    btn.textContent = open ? 'Închide' : 'Meniu';
    document.body.style.overflow = open ? 'hidden' : '';
  };
  btn.addEventListener('click', () => setMenu(!bar.classList.contains('is-open')));
  $$('.bar-links a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  matchMedia('(min-width: 901px)').addEventListener('change', () => setMenu(false));
}

// ---------- PLANIFICATORUL ----------
// Rezumatul din stânga se rescrie la fiecare răspuns. La trimitere se deschide aplicația de email a
// vizitatorului, cu planul completat; dacă nu are una, îl poate copia de pe pagină.
{
  const form = $('#plan');
  if (form) {
    const PRICE = { Premium: 40, Luxury: 57 }; // euro pe metru pătrat, TVA inclus
    const PLACE = { Apartament: 'Un apartament', Casă: 'O casă', 'O cameră': 'O cameră', 'Bucătărie sau baie': 'O bucătărie sau o baie' };
    const KEYS = { esential: 'Esențial', premium: 'Premium', luxury: 'Luxury' };
    const lei = new Intl.NumberFormat('ro-RO');

    const wanted = KEYS[new URLSearchParams(location.search).get('pachet')];
    if (wanted) $(`[name=pachet][value="${wanted}"]`, form).checked = true;

    const read = () => {
      const d = Object.fromEntries(new FormData(form));
      d.mp = parseInt(d.mp, 10) || 0;
      d.total = PRICE[d.pachet] && d.mp ? `${lei.format(PRICE[d.pachet] * d.mp)} €` : '';
      return d;
    };
    const show = () => {
      const d = read();
      const size = d.mp ? ` de ${lei.format(d.mp)} mp` : '';
      $('#sum-line').textContent = PLACE[d.spatiu] + size + (d.pachet === 'Nu știu încă' ? '' : `, cu pachetul ${d.pachet}`);
      const [price, note] = d.total
        ? [d.total, 'TVA inclus. Este prețul proiectării, fără materiale, mobilier și lucrări.']
        : d.pachet === 'Esențial'
          ? ['Preț personalizat', 'Îl calculez în funcție de metraj și de complexitate.']
          : PRICE[d.pachet]
            ? [`${PRICE[d.pachet]} € / mp`, 'Scrie suprafața și îți arăt pe loc o estimare.']
            : ['Alegem împreună', 'Îți recomand pachetul potrivit după ce îmi trimiți planul.'];
      $('#sum-price').textContent = price;
      $('#sum-note').textContent = note;
    };
    form.addEventListener('input', show);
    show();

    let text = '';
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = read();
      text = [
        `Nume: ${d.name}`,
        `Email: ${d.email}`,
        '',
        `Spațiu: ${d.spatiu}`,
        d.mp ? `Suprafață: ${d.mp} mp` : null,
        `Pachet: ${d.pachet}`,
        d.total ? `Estimare: ${d.total}, TVA inclus` : null,
        `Etapă: ${d.etapa}`,
        d.message ? `\n${d.message}` : null,
      ].filter((x) => x !== null).join('\n');
      $('.sent').hidden = false;
      location.href = `mailto:${EMAIL}?subject=${encodeURIComponent('Plan interior: ' + d.name)}&body=${encodeURIComponent(text)}`;
    });
    $('#copy').addEventListener('click', async (e) => {
      try {
        await navigator.clipboard.writeText(`Către: ${EMAIL}\n\n${text}`);
        e.target.textContent = 'Plan copiat';
      } catch {
        e.target.textContent = 'Nu s-a putut copia';
      }
    });
  }
}

// ---------- CONSULTANȚĂ: calendarul Google se deschide direct în pagină ----------
{
  const dialog = $('.booking');
  if (dialog) {
    $$('[data-book]').forEach((a) => a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || !dialog.showModal) return;
      e.preventDefault();
      const frame = $('iframe', dialog);
      if (!frame.src) frame.src = a.href;
      lenis?.stop();
      dialog.showModal();
    }));
    dialog.addEventListener('close', () => lenis?.start());
    $('button', dialog).addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  }
}
