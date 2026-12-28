// Un singur fișier pentru tot site-ul. Fiecare bloc pornește doar dacă elementul lui există pe pagină.
// Fără JavaScript, tot conținutul rămâne vizibil și toate linkurile funcționează.

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EMAIL = 'raelleinteriordesign@gmail.com';

// ---------- DERULARE LINĂ (doar cu mouse sau trackpad; pe telefon rămâne cea nativă) ----------
const lenis = !calm && window.Lenis
  ? new Lenis({ autoRaf: true, lerp: 0.09, anchors: { offset: 0 }, prevent: (el) => el.closest?.('.booking') })
  : null;

// ---------- ANTET ȘI MENIU ----------
{
  const bar = $('.bar');
  const btn = $('.menu-btn');
  const cover = $('.cover');
  let last = scrollY;

  const update = () => {
    if (cover) bar.classList.toggle('is-cover', scrollY < innerHeight * 0.6);
    if (Math.abs(scrollY - last) < 6) return;
    bar.classList.toggle('is-away', scrollY > last && scrollY > 80 && !bar.classList.contains('is-open'));
    last = scrollY;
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

// ---------- TONUL PAGINII ----------
// Secțiunea care trece prin mijlocul ecranului dă tonul întregii pagini; CSS-ul face trecerea lentă.
{
  const seen = new IntersectionObserver(
    (list) => list.forEach((e) => { if (e.isIntersecting) document.body.dataset.tone = e.target.dataset.tone; }),
    { rootMargin: '-50% 0px -50% 0px' }
  );
  $$('main > [data-tone], .foot').forEach((s) => seen.observe(s));
}

// ---------- FOTOGRAFIILE SE DEZVELESC ----------
// Observăm părintele: elementul însuși e tăiat complet de clip-path și nu ar fi considerat vizibil.
{
  const seen = new IntersectionObserver(
    (list) => list.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      seen.unobserve(e.target);
    }),
    { threshold: 0, rootMargin: '0px 0px -8% 0px' }
  );
  $$('.pic').forEach((p) => seen.observe(p));
}

// ---------- OFERTĂ: formular fără server ----------
// La trimitere se deschide aplicația de email a vizitatorului, cu mesajul completat.
// Dacă nu are una, poate copia mesajul de pe pagină.
{
  const form = $('#quote-form');
  if (form) {
    const wanted = new URLSearchParams(location.search).get('pachet');
    const pick = $$('[name=pachet]', form).find((r) => r.dataset.key === wanted);
    if (pick) pick.checked = true;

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
      lenis?.stop();
      dialog.showModal();
    }));
    dialog.addEventListener('close', () => lenis?.start());
    $('button', dialog).addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  }
}
