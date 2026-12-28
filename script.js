// Un singur fișier pentru tot site-ul. Fiecare bloc pornește doar dacă elementul lui există pe pagină.
// Fără JavaScript, tot conținutul rămâne vizibil și toate linkurile funcționează.

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EMAIL = 'raelleinteriordesign@gmail.com';

// ---------- ANTET: dispare la scroll în jos, revine la scroll în sus ----------
{
  const bar = $('.bar');
  const btn = $('.menu-btn');
  let last = scrollY;

  addEventListener('scroll', () => {
    if (Math.abs(scrollY - last) < 6) return;
    bar.classList.toggle('is-away', scrollY > last && scrollY > 80 && !bar.classList.contains('is-open'));
    last = scrollY;
  }, { passive: true });

  const setMenu = (open) => {
    bar.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', open);
    btn.textContent = open ? 'Închide' : 'Meniu';
    document.body.style.overflow = open ? 'hidden' : '';
  };
  btn.addEventListener('click', () => setMenu(!bar.classList.contains('is-open')));
  $$('nav a', bar).forEach((a) => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  matchMedia('(min-width: 861px)').addEventListener('change', () => setMenu(false));
}

// ---------- PRAG: ușa din prima secțiune se deschide până umple ecranul ----------
// Măsurăm locul ușii în pagină, apoi, pe măsură ce se derulează, interpolăm între ea și tot ecranul.
// Animăm doar clip-path și transform, ca mișcarea să rămână fluidă.
{
  const box = $('.threshold');
  if (box && !calm) {
    const stage = $('.stage', box);
    const door = $('.opening', box);
    const img = $('img', door);
    const caption = $('.stage-caption', box);
    const RATIO = 4 / 5; // proporția fotografiei
    const mix = (a, b, t) => a + (b - a) * t;
    let from, W, H, queued = false;

    const draw = () => {
      queued = false;
      const run = box.offsetHeight - H;
      const raw = Math.min(1, Math.max(0, -box.getBoundingClientRect().top / (run * 0.8)));
      const p = raw * raw * (3 - 2 * raw);
      const l = mix(from.l, 0, p), t = mix(from.t, 0, p), w = mix(from.w, W, p), h = mix(from.h, H, p);
      const full = Math.max(W, H * RATIO);
      const iw = mix(Math.max(from.w, from.h * RATIO), full, p);
      const ih = iw / RATIO;
      door.style.clipPath = `inset(${t}px ${W - l - w}px ${H - t - h}px ${l}px)`;
      img.style.transform = `translate(${l + (w - iw) / 2}px, ${t + (h - ih) * 0.55}px) scale(${iw / full})`;
      caption.style.opacity = Math.max(0, (raw - 0.75) * 4);
      caption.inert = raw < 0.9;
      caption.style.pointerEvents = raw < 0.9 ? 'none' : 'auto';
    };

    const measure = () => {
      box.classList.remove('is-live');
      door.style.clipPath = img.style.cssText = '';
      const s = stage.getBoundingClientRect(), d = door.getBoundingClientRect();
      from = { l: d.left - s.left, t: d.top - s.top, w: d.width, h: d.height };
      box.classList.add('is-live');
      W = stage.clientWidth; H = stage.clientHeight;
      const full = Math.max(W, H * RATIO);
      img.style.width = full + 'px';
      img.style.height = full / RATIO + 'px';
      draw();
    };

    let lastW = 0;
    const resize = () => {
      // pe telefon, bara browserului schimbă doar înălțimea: nu remăsurăm degeaba
      if (innerWidth === lastW && matchMedia('(pointer: coarse)').matches) return;
      lastW = innerWidth;
      measure();
    };
    resize();
    document.fonts.ready.then(measure);
    addEventListener('resize', resize);
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(draw); } }, { passive: true });
  }
}

// ---------- SERVICII: imaginea se schimbă odată cu serviciul citit ----------
{
  const pics = $$('.svc-pic img');
  const items = $$('.svc-list li');
  let on = 0;
  const show = (i) => {
    if (i === on) return;
    pics.forEach((p) => p.classList.remove('was-on'));
    pics[on].classList.replace('is-on', 'was-on');
    pics[i].classList.add('is-on');
    on = i;
  };
  if (pics.length) {
    const seen = new IntersectionObserver(
      (list) => list.forEach((e) => e.isIntersecting && show(items.indexOf(e.target))),
      { rootMargin: '-45% 0px -45% 0px' }
    );
    items.forEach((li, i) => { seen.observe(li); li.addEventListener('pointerenter', () => show(i)); });
  }
}

// ---------- PREȚURI: estimare după suprafață ----------
{
  const range = $('#area');
  if (range) {
    const suma = new Intl.NumberFormat('ro-RO', { useGrouping: 'always' });
    const update = () => {
      const mp = +range.value;
      $('#area-out').textContent = `${mp} mp`;
      $$('[data-rate]').forEach((el) => {
        el.textContent = `${suma.format(mp * el.dataset.rate)} € pentru ${mp} mp, TVA inclus`;
      });
      $$('[data-plan]').forEach((a) => { a.href = `oferta.html?pachet=${a.dataset.plan}&mp=${mp}`; });
    };
    range.addEventListener('input', update);
    update();
  }
}

// ---------- OFERTĂ: formular fără server ----------
// La trimitere se deschide aplicația de email a vizitatorului, cu mesajul completat.
// Dacă nu are una, poate copia mesajul de pe pagină.
{
  const form = $('#quote-form');
  if (form) {
    const q = new URLSearchParams(location.search);
    const pick = $$('[name=pachet]', form).find((r) => r.dataset.key === q.get('pachet'));
    if (pick) pick.checked = true;
    if (/^\d{1,4}$/.test(q.get('mp') || '')) form.elements.mp.value = q.get('mp');

    let text = '';
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(form));
      text = [
        `Nume: ${d.name}`,
        `Email: ${d.email}`,
        `Pachet: ${d.pachet}`,
        d.mp ? `Suprafață: ${d.mp} mp` : null,
        '',
        d.message,
      ].filter((x) => x !== null).join('\n');
      $('.sent').hidden = false;
      location.href = `mailto:${EMAIL}?subject=${encodeURIComponent('Cerere ofertă: ' + d.name)}&body=${encodeURIComponent(text)}`;
    });
    $('#copy').addEventListener('click', async (e) => {
      try {
        await navigator.clipboard.writeText(`Către: ${EMAIL}\n\n${text}`);
        e.target.textContent = 'Mesaj copiat';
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
      dialog.showModal();
    }));
    $('button', dialog).addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  }
}
