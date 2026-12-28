// Un singur fișier pentru tot site-ul. Fiecare bloc pornește doar dacă elementul lui există pe pagină.
// Fără JavaScript sau cu mișcare redusă, tot conținutul rămâne vizibil și toate linkurile funcționează.

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const motion = document.documentElement.classList.contains('motion');
const EMAIL = 'raelleinteriordesign@gmail.com';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const span = (v, a, b) => clamp((v - a) / (b - a)); // unde se află v între a și b, de la 0 la 1
const ease = (t) => t * t * (3 - 2 * t);

// ---------- DERULARE LINĂ (doar cu mouse sau trackpad; pe telefon rămâne cea nativă) ----------
const lenis = motion && window.Lenis
  ? new Lenis({ autoRaf: false, lerp: 0.085, anchors: true, prevent: (el) => el.closest?.('.booking') })
  : null;

// ================================================================
// MIȘCAREA
// Fiecare compoziție înregistrează aici o funcție care o desenează pentru poziția curentă a paginii.
// Pozițiile se măsoară o singură dată (și la redimensionare); la derulare nu se mai citește nimic din pagină.
// ================================================================
if (motion) {
  const acts = [];
  let vw = 0;
  let vh = 0;
  let px = 0; // poziția cursorului față de centrul ecranului, de la -1 la 1, cu întârziere
  let py = 0;
  let tx = 0;
  let ty = 0;
  let dirty = true;

  const act = (el, measure, draw) => acts.push({ el, measure, draw, top: 0, h: 0, live: true });
  const wide = matchMedia('(min-width: 901px)');

  // ---------- Coperta: mergi prin ușă ----------
  {
    const el = $('.cover');
    if (el) {
      const [door, room, veil, mark, here] = ['.door', '.room', '.veil', '.wordmark', '.here'].map((s) => $(s, el));
      const corners = $$('.l,.r', el);
      let zoom = 1;
      act(el, () => {
        // Cât trebuie mărită ușa ca deschiderea ei să acopere ecranul, și în jurul cărui punct.
        const w = door.offsetWidth;
        const h = door.offsetHeight;
        const t = door.offsetTop;
        const eye = 0.62; // înălțimea din ușă care ajunge în mijlocul ecranului
        zoom = 1.015 * Math.max(vw / (0.7642 * w), (0.5 * vh) / ((1 - eye) * h), (0.5 * vh) / ((eye - 0.0734) * h));
        const fixed = (zoom * (t + eye * h) - vh / 2) / (zoom - 1);
        door.style.transformOrigin = `50% ${fixed - t}px`;
      }, (y, a) => {
        const p = y / (a.h - vh);
        const z = ease(span(p, 0, 0.84));
        const far = 1 - z;
        door.style.transform = `scale(${zoom ** z})`;
        room.style.transform = `translate(${-px * 1.1 * far}%,${-py * 0.5 * far}%) scale(${1.2 - 0.2 * z})`;
        veil.style.opacity = 0.33 * (1 - span(p, 0.05, 0.6));
        mark.style.transform = `translate(${px * 5}px,${py * 3}px) scale(${1 + 0.22 * z})`;
        mark.style.opacity = 1 - span(p, 0.3, 0.52);
        corners.forEach((c) => { c.style.opacity = 1 - span(p, 0.02, 0.16); });
        here.style.opacity = span(p, 0.8, 0.92);
        here.style.visibility = p > 0.8 ? 'visible' : 'hidden';
      });
    }
  }

  // ---------- Scena: cuvintele se întâlnesc pe linia fotografiei ----------
  // d = distanța față de poziția așezată: 1 cu un ecran mai jos, 0 așezată, -1 cu un ecran mai sus
  const stage = (el) => {
    const a = $('.a', el);
    const b = $('.b', el);
    const img = $('.pic img', el);
    // pair: -1 = cuvintele vin din părți opuse (la derulare); 1.9 = vin din aceeași parte, cu viteze diferite (la cortină)
    return (d, apart = 0, grow = 1, pair = -1) => {
      const near = 1 - Math.abs(d);
      const lift = d * vh * (wide.matches ? 0.2 : 0.06);
      a.style.transform = `translate(${-apart * vw * 0.3 + px * 7 * near}px,${lift + py * 4 * near}px)`;
      b.style.transform = `translate(${apart * vw * 0.3 + px * 7 * near}px,${pair * lift + py * 4 * near}px)`;
      a.style.opacity = b.style.opacity = 1 - span(apart, 0.45, 0.95);
      img.style.transform = `translate(${-px * 0.9 * near}%,${d * 6 - py * 0.7 * near}%) scale(1.14)`;
      img.parentNode.style.transform = grow === 1 ? '' : `scale(${grow})`;
    };
  };

  $$('main > .stage').forEach((el) => {
    const draw = stage(el);
    act(el, null, (y) => draw(clamp(-y / vh, -1, 1)));
  });

  // Prima scenă a paginii: cuvintele se dau la o parte și fotografia crește
  $$('.opener').forEach((el) => {
    const draw = stage(el);
    const pic = $('.pic', el);
    const quiet = $$('.l,.r', el);
    let max = 1;
    act(el, () => { max = Math.min((vh * 0.96) / pic.offsetHeight, (vw * 0.94) / pic.offsetWidth); }, (y, a) => {
      const travel = a.h - vh;
      const p = ease(clamp(y / travel));
      draw(clamp((travel - y) / vh, -1, 0), p, 1 + (max - 1) * p);
      quiet.forEach((q) => { q.style.opacity = 1 - span(p, 0, 0.3); });
    });
  });

  // Cele trei proiecte: fiecare scenă urcă peste cea dinainte, ca o cortină
  $$('.scene').forEach((el) => {
    const list = $$('.stage', el);
    const draws = list.map(stage);
    const HOLD = 0.4;
    const WIPE = 0.85;
    const settled = (i) => i * (HOLD + WIPE) + (i ? 0.12 : 0);
    act(el, null, (y, a) => {
      const t = y / vh;
      const w = list.map((_, i) => (i ? ease(span(t, i * (HOLD + WIPE) - WIPE, i * (HOLD + WIPE))) : 1));
      const end = (a.h - vh) / vh;
      list.forEach((s, i) => {
        const next = w[i + 1] ?? 0;
        if (i) s.style.clipPath = w[i] >= 1 ? 'none' : `inset(${(1 - w[i]) * 100}% 0 0 0)`;
        const enter = i ? 1 - w[i] : clamp(-t);
        const leave = i < list.length - 1 ? next : clamp(t - end);
        const pinned = i ? !(i === list.length - 1 && leave > 0) : t > 0;
        draws[i](enter - leave, 0, 1, pinned ? 1.9 : -1);
      });
    });
    list.forEach((s, i) => { s.restAt = () => el.getBoundingClientRect().top + scrollY + settled(i) * vh; });
  });

  // ---------- Gândul: cuvintele se luminează pe rând ----------
  $$('.say').forEach((el) => {
    const text = $('p,blockquote', el);
    const walk = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walk.nextNode()) nodes.push(walk.currentNode);
    nodes.forEach((n) => {
      const parts = n.data.split(/(\s+)/).filter(Boolean).map((w) => {
        if (/^\s+$/.test(w)) return w;
        const i = document.createElement('i');
        i.textContent = w;
        return i;
      });
      n.replaceWith(...parts);
    });
    const words = $$('i', text);
    let from = 0;
    let to = 1;
    act(el, () => {
      const r = text.getBoundingClientRect();
      const top = r.top - el.getBoundingClientRect().top;
      from = top - vh * 0.86;
      to = top + r.height - vh * 0.52;
    }, (y) => {
      const n = span(y, from, to) * words.length;
      words.forEach((w, i) => w.classList.toggle('on', i < n));
    });
  });

  // ---------- Galeria: derularea verticală devine mers pe orizontală ----------
  $$('.walk').forEach((el) => {
    const track = $('.track', el);
    const items = $$('.item', el);
    const imgs = $$('.pic img', el);
    let mid = [];
    let travel = 0;
    act(el, () => {
      const live = wide.matches;
      el.classList.toggle('is-live', live);
      if (live) {
        travel = track.scrollWidth - vw;
        el.style.height = `${travel + vh}px`;
        mid = items.map((i) => i.offsetLeft + i.offsetWidth / 2);
      } else {
        el.style.height = track.style.transform = '';
        mid = items.map((i) => i.offsetTop + i.offsetHeight / 2);
      }
    }, (y) => {
      if (wide.matches) {
        const x = clamp(y, 0, travel);
        track.style.transform = `translate3d(${-x}px,0,0)`;
        el.style.setProperty('--p', x / travel);
        imgs.forEach((img, i) => {
          const d = clamp((mid[i] - x - vw / 2) / vw, -1, 1);
          img.style.transform = `translate(${d * -6}%,0) scale(1.14)`;
        });
      } else {
        imgs.forEach((img, i) => {
          const d = clamp((mid[i] - y - vh / 2) / vh, -1, 1);
          img.style.transform = `translate(0,${d * -6}%) scale(1.14)`;
        });
      }
    });
  });

  // ---------- Subsolul: semnătura urcă la locul ei ----------
  {
    const el = $('.foot');
    const mark = $('.wordmark', el);
    act(el, null, (y) => { mark.style.transform = `translate(${px * 5}px,${clamp(-y / vh) * vh * 0.24 + py * 3}px)`; });
  }

  // ---------- Bucla ----------
  const measure = () => {
    vw = document.documentElement.clientWidth;
    vh = innerHeight;
    // în ordinea din pagină: galeria își schimbă înălțimea, iar ce urmează se măsoară după ea
    acts.sort((a, b) => (a.el.compareDocumentPosition(b.el) & 4 ? -1 : 1));
    acts.forEach((a) => {
      a.measure?.();
      const r = a.el.getBoundingClientRect();
      a.top = r.top + scrollY;
      a.h = r.height;
      a.live = true;
    });
    dirty = true;
  };
  let last = -1;
  const frame = (time) => {
    lenis?.raf(time);
    px += (tx - px) * 0.06;
    py += (ty - py) * 0.06;
    const y = scrollY;
    const pointer = Math.abs(tx - px) + Math.abs(ty - py) > 0.002;
    if (y !== last || pointer || dirty) {
      acts.forEach((a) => {
        const on = y > a.top - vh * 1.2 && y < a.top + a.h + vh * 0.2;
        if (on || a.live) a.draw(y - a.top, a); // încă o desenare după ieșire, ca să rămână la capăt
        a.live = on;
      });
      last = y;
      dirty = false;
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

  // ---------- Trecerea într-un proiect ----------
  // Scena se așază, apoi pagina proiectului se deschide cu exact aceeași compoziție.
  $$('a.stage').forEach((s) => {
    const rest = s.restAt ?? (() => s.getBoundingClientRect().top + scrollY);
    s.addEventListener('click', (e) => {
      if (!lenis || e.metaKey || e.ctrlKey || e.shiftKey || Math.abs(rest() - scrollY) < 4) return;
      e.preventDefault();
      const go = () => { location.href = s.href; };
      lenis.scrollTo(rest(), { duration: 0.7, lock: true, onComplete: go });
      setTimeout(go, 1200);
    });
    s.addEventListener('focus', () => {
      if (s.matches(':focus-visible') && Math.abs(rest() - scrollY) > 4) lenis?.scrollTo(rest(), { duration: 0.8 });
    });
  });
}

// ---------- ANTET ȘI MENIU ----------
{
  const bar = $('.bar');
  const btn = $('.menu-btn');
  const cover = $('.cover');
  let last = scrollY;

  const update = () => {
    const y = scrollY;
    if (cover) bar.classList.toggle('is-cover', y < cover.offsetHeight - innerHeight * 1.4);
    if (Math.abs(y - last) < 6 && y > 6) return;
    bar.classList.toggle('is-away', y > last && y > 60 && !bar.classList.contains('is-open'));
    bar.classList.toggle('is-solid', y < last && y > 60);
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

// ---------- TONUL PAGINII: noapte sau zi ----------
// Secțiunea care trece prin mijlocul ecranului dă tonul întregii pagini; CSS-ul face trecerea lentă.
{
  const seen = new IntersectionObserver(
    (list) => list.forEach((e) => { if (e.isIntersecting) document.body.dataset.tone = e.target.dataset.tone; }),
    { rootMargin: '-50% 0px -50% 0px' }
  );
  $$('main > [data-tone], .foot').forEach((s) => seen.observe(s));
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
