// The key in the left edge of the screen turns the sound on, and off again. That is all it does: nothing here moves the page. The reader scrolls, and the toys make their sounds as their pictures pass.
//   const k = soundKey(key, page)      key: the button with the wind-up key        page: what page.js lends: says (for screen readers), last (the last picture), end() (the last place of the page)
//   k.at(x)                            the film shows picture x                    k.found(name, i, all)      a thing of a verse was found
const { nextFrame } = await import(self.__player || './film.js?v=c632653b'),
  { musicBox } = await import('./music.js?v=c632653b' + (/\?\d+$/.exec(import.meta.url)?.[0] || '')); // page.js asks for this file again under a new address when it was lost (Safari remembers a failure), and music.js has to follow that. __player: the address of the player, if that was lost
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  $$ = (s, e = document) => [...e.querySelectorAll(s)],
  beat = (t) => {
    const n = performance.now();
    return n - t > 60 || t > n ? n : t;
  },
  no = () => {};
const TURNS = 24,
  WIDE = 6,
  APPLE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); // img/key.webp shows the key in 24 positions, six in a row
const FIRST = 'Go ahead, investigate me.\nScroll down. Press for sound.',
  LISTEN = 'Now scroll, and listen.\nPress again for quiet.';
export function soundKey(key, page) {
  let on = false,
    kept = false,
    peep = false,
    x = 0,
    copies = 0,
    ctx = null,
    box = null,
    refused = 0;
  const tag = key.querySelector('.tag'),
    tall = matchMedia('(max-aspect-ratio: 1/1)'),
    slim = matchMedia('(max-width: 339px)'),
    calm = matchMedia('(prefers-reduced-motion: reduce)'),
    say = (s) => {
      page.says.textContent = s;
    };

  // ---- the key as the reader sees it: in the left edge of the first and the last screen, and everywhere once somebody has wound it. Who scrolls first sees it look in after a rest, where no words lie under it, and on the narrowest screens (slim) it never stands on words but while it plays: there its tag comes after a rest too, where the whole place for it is free. On a phone's last screen the links stand at the left, there it comes from the right
  let face = -1,
    shown = null,
    right = false,
    moving = 0,
    words = '',
    until = 0,
    worn = null,
    spinning = false,
    named = '';
  const show = (n, rest) => {
      n = ((Math.round(n) % TURNS) + TURNS) % TURNS;
      if (rest && n > 8 && n < 13) n = n < 11 ? 8 : 13;
      if (n !== face) {
        face = n;
        key.style.setProperty('--x', n % WIDE);
        key.style.setProperty('--y', Math.floor(n / WIDE));
      }
    },
    last = () => x > page.last - 16,
    foot = () => (document.documentElement.classList.contains('calm') ? scrollY > page.end() - 9 : x > page.last + 16),
    home = () => x > page.last + 8 || page.end() - scrollY < 160; // foot: the last words come by under the key, or fly in beside it. The tag waits until they stand
  const name = () => {
    const n = on
        ? 'Turn the sound off'
        : `${x < 14 ? FIRST.replace('\n', ' ') : 'With sound?'} The toys make their sounds while you scroll`,
      t = (worn || '').replace('\n', ' ');
    return n.startsWith(t) ? n : `${t.replace(/[^.?]$/, '$&.')} ${n}`;
  }; // what the next press does, with the words of the tag in it: who steers by voice says what stands there
  function stand() {
    const other = tall.matches && last();
    if (other !== right && !moving) {
      const seen = shown;
      right = other;
      key.classList.remove('out');
      shown = null;
      moving = setTimeout(
        () => {
          moving = 0;
          key.classList.toggle('right', right);
          key.offsetWidth;
          stand();
        },
        seen ? 420 : 0,
      );
    }
    if (moving) return;
    const ends = (!slim.matches || (peep && free(262))) && (x < 14 || (home() && foot())),
      out =
        (slim.matches ? on || performance.now() < until : kept) ||
        ends ||
        peep ||
        (document.activeElement === key && key.matches(':focus-visible'));
    if (out !== shown) {
      shown = out;
      key.classList.toggle('out', out);
      key.tabIndex = out ? 0 : -1;
    }
    key.classList.toggle('small', !ends);
    key.classList.toggle('wound', on);
    const text = performance.now() < until ? words : !ends ? '' : x < 14 ? (on ? LISTEN : FIRST) : on ? '' : 'With sound?';
    if (text !== worn) {
      worn = text;
      const [line, below] = text.split('\n');
      if (text) tag.textContent = line;
      if (below) tag.append(' ', Object.assign(document.createElement('small'), { textContent: below }));
      tag.hidden = !text;
    }
    const n = name();
    if (n !== named) {
      key.setAttribute('aria-label', (named = n));
      key.title = n;
      key.setAttribute('aria-description', '');
    }
  }
  const tell = (text, s) => {
    words = text;
    until = performance.now() + s * 1000;
    tag.classList.remove('go');
    tag.offsetWidth;
    tag.classList.add('go');
    stand();
    setTimeout(stand, s * 1000 + 30);
  };
  try {
    kept = !!sessionStorage.jbKey;
  } catch {} // who goes to a link and comes back finds the key where it was
  const keep = () => {
      kept = true;
      try {
        sessionStorage.jbKey = 1;
      } catch {}
    },
    free = (wide = 46) => {
      const k = key.getBoundingClientRect();
      return !$$('.card, .slip, .roll, .verse, .case, #clue.on .ticket, .first .words > *, .spot.on .words > *, .calm .words > *').some(
        (e) => {
          const r = e.getBoundingClientRect();
          return r.width && r.left < wide && r.right > 0 && r.top < k.bottom && r.bottom > k.top;
        },
      );
    };
  let peeping = 0;
  const hidden = () => (slim.matches ? !on : !kept && x > 14 && !last()),
    rested = () => {
      clearTimeout(peeping);
      if (peep) {
        peep = false;
        stand();
      }
      peeping = setTimeout(() => {
        if (hidden() && free()) {
          peep = true;
          stand();
        }
      }, 3500);
    };
  let beside = 0;
  addEventListener(
    'scroll',
    () => {
      clearTimeout(beside);
      beside = setTimeout(() => key.classList.toggle('aside', !free(40)), 240);
    },
    { passive: true },
  ); // where a paper comes to rest under the key, it steps aside: it never stands on a letter
  function set(to, by) {
    if (to === on) return;
    on = to;
    stand();
    dispatchEvent(new CustomEvent('sound', { detail: { on, by } }));
  } // page.js writes it down for the log at the end of the case file. by: key (or Escape), hidden (an iPhone went to something else), lost (a call has taken the sound away)
  function spin() {
    const t0 = performance.now(),
      from = face;
    spinning = true;
    const go = (now) => {
      const u = clamp((beat(now) - t0) / 480, 0, 1);
      show(from - Math.floor(u * 18));
      if (u < 1) nextFrame(go);
      else spinning = false;
    };
    nextFrame(go);
  }

  // ---- the sound. In silent mode an iPhone keeps a page quiet unless a film with a sound track plays in it, so a tiny silent film goes along there
  let helper = null,
    lost = false,
    rest = false;
  const silent = APPLE ? [new URL('hush.mp4?v=c632653b', import.meta.url).href] : []; // it comes out of the pocket, for Safari plays a film from a server only if that hands it out in pieces; the server is the second way
  if (APPLE)
    fetch(silent[0])
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
      .then((b) => {
        silent.unshift(URL.createObjectURL(new Blob([b], { type: 'video/mp4' })));
      })
      .catch(no);
  function hush(play) {
    if (!APPLE) return;
    if (!play) return helper?.pause();
    if (!helper) {
      helper = document.createElement('video');
      helper.playsInline = true;
      helper.setAttribute('playsinline', '');
      helper.preload = 'auto';
      helper.src = silent[0];
      let tried = false;
      const change = () => {
        const other = silent.find((u) => u !== helper.src);
        if (tried || !other || helper.currentTime > 0.05) return;
        tried = true;
        helper.src = other;
        if (on) helper.play()?.catch(no);
      };
      helper.addEventListener('error', change);
      setTimeout(() => {
        if (!helper.paused) change();
      }, 2500);
      helper.addEventListener('timeupdate', () => {
        if (helper.currentTime > helper.duration - 3) helper.currentTime = 0.2;
      }); // not by loop: a film that loops lets the screen go dark
      helper.addEventListener('webkitbeginfullscreen', () => {
        helper.pause();
        try {
          helper.webkitExitFullscreen();
        } catch {}
        hush = no;
      }); // an app that shows every film full screen: then without it
    }
    try {
      helper.play()?.catch(no);
    } catch {}
  }
  // lost: on an iPhone the reader's own music, a call or a pulled plug has taken the sound away. The page does not take it back: the next touch turns the box off, and only the key brings it again. rest: the sound sleeps because nobody has touched the page for a while
  const own = (c) =>
      c.addEventListener('statechange', () => {
        if (c !== ctx) return;
        if (c.state === 'running') lost = rest = false;
        else if (APPLE)
          setTimeout(() => {
            if (c === ctx && on && !rest && !document.hidden && c.state !== 'running') lost = true;
          }, 300);
      }),
    sleepy = () => {
      rest = true;
      try {
        ctx?.suspend()?.catch(no);
      } catch {}
    };
  function sound(tap, press) {
    // inside a tap, and in this order: the silent film, then the sound. Tells whether it runs. press: the reader has pressed the key
    if (APPLE && box?.on && !rest && !press && ctx.state !== 'running') return Promise.resolve(false); // it was wound, it does not sleep and it does not run: somebody has just taken the sound away, and own() will say so in a moment
    hush(true);
    drowsy();
    if (ctx && refused > 1) {
      try {
        ctx.close()?.catch(no);
      } catch {}
      ctx = box = null;
      refused = 0;
    } // refused twice after a call or another app: a new one
    if (!ctx) {
      try {
        if (navigator.audioSession) navigator.audioSession.type = 'playback';
      } catch {}
      try {
        ctx = new (self.AudioContext || self.webkitAudioContext)();
        box = musicBox(ctx);
        own(ctx);
      } catch {
        ctx = box = null;
        return Promise.resolve(false);
      }
    }
    const mine = ctx;
    let up;
    try {
      up = Promise.resolve(mine.resume()).catch(no);
    } catch {
      up = Promise.resolve();
    }
    return Promise.race([up, sleep(700)]).then(() => {
      const ok = mine.state === 'running';
      if (tap && mine === ctx) refused = ok ? 0 : refused + 1;
      if (!ok)
        up.then(() => {
          if (mine === ctx && mine.state === 'running' && on && !box.on) {
            refused = 0;
            box.wind();
          }
        });
      return ok;
    }); // a sound card may need longer than that to start: then the box is wound as soon as it is there
  }
  let down = true,
    clicked = -1e9,
    woken = -1e9,
    doze = 0,
    away = false,
    shooed = -1e9;
  const when = (e) => e.timeStamp || performance.now();
  const over = (e) => {
      if (e.target !== document.documentElement) return false;
      const p = e.touches?.[0] || e,
        r = key.getBoundingClientRect();
      return p.clientX >= r.left && p.clientX <= r.right && p.clientY >= r.top && p.clientY <= r.bottom;
    },
    mine = (e) => e.target instanceof Node && (key.contains(e.target) || over(e)),
    wind = (ok) => {
      if (ok && on) box?.wind();
    },
    mend = (e) => {
      if (!on || (e && mine(e))) return;
      if (lost) return stop('lost');
      if (ctx?.state !== 'running')
        sound(!!e).then((ok) => {
          if (!box?.on) wind(ok);
        });
      else {
        if (!box.on) box.wind();
        if (helper?.paused) hush(true);
      }
    };
  const drowsy = () => {
    clearTimeout(doze);
    doze = setTimeout(() => {
      hush(false);
      sleepy();
    }, 25000);
  }; // the phone may go dark again when nobody touches it, and the sound sleeps until the next touch or movement

  // ---- what a press does ------------------------------------------------------------------------------------------------------------------------------
  function start() {
    keep();
    set(true, 'key');
    const up = sound(true, true);
    if (!calm.matches) spin();
    tell(x < 14 ? LISTEN : last() ? 'Sound on' : 'Now scroll, and listen', 4.5);
    say('The sound is on. The toys make their sounds while you scroll.');
    drowsy();
    up.then((ok) => {
      wind(ok);
      if (!ctx && on) {
        stop('none');
        tell('No sound here', 4);
        say('This browser does not play the sounds.');
      }
    });
  }
  function stop(by) {
    set(false, by);
    lost = false;
    until = 0;
    box?.stop();
    hush(false);
    setTimeout(() => {
      if (!on) sleepy();
    }, 500);
    say('The sound is off.');
    if (by === 'key') tell('Sound off', 2.4);
    else stand();
  }
  addEventListener(
    'pointerdown',
    (e) => {
      down = mine(e);
    },
    { passive: true, capture: true },
  );
  key.addEventListener('click', (e) => {
    if (e.detail && !down) return;
    const now = when(e),
      twice = now - clicked < 380;
    clicked = now;
    if (!twice) on && !lost ? stop('key') : start();
  }); // down: a press that began on the page is none for the key, even if the key's tag has come under the finger meanwhile. twice: a quick finger taps two times and means it once
  key.addEventListener('blur', () => stand());
  key.addEventListener('keydown', (e) => {
    if (e.repeat && e.key === 'Enter') return e.preventDefault();
    if (e.key !== 'Tab' || scrollY < 40) return; // Enter that is held down is one press
    const all = $$('a[href], button, [tabindex="0"]').filter(
        (n) => n !== key && n.tabIndex >= 0 && !n.disabled && n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden',
      ),
      seen = (n, side) => n.getBoundingClientRect()[side],
      next = e.shiftKey ? all.filter((n) => seen(n, 'bottom') < innerHeight).at(-1) : all.find((n) => seen(n, 'top') > 0);
    if (next) {
      e.preventDefault();
      next.focus();
    } // the key stands near the top of the page and is in use everywhere: from it Tab goes on where the reader is
  });
  addEventListener('click', (e) => {
    if (e.target === document.documentElement && (e.detail ? down : mine(e)) && when(e) - clicked >= 380) key.click();
  }); // while the looking glass flies the whole page is a picture, and a press on the key lands on that picture. The place where it was pressed belongs to it until the flight is over
  const hear = (names, does, how) => {
    for (const n of names)
      addEventListener(
        n,
        (e) => {
          if (!document.querySelector('dialog[open], #clips.on')) does(e);
        },
        how,
      );
  }; // while a dialog is open, every touch and every key belongs to it
  hear(
    ['touchend', 'click', 'keydown'],
    (e) => {
      drowsy();
      mend(e);
    },
    { passive: true },
  );
  hear(
    ['keydown'],
    (e) => {
      if (e.key !== 'Escape' || !on || document.querySelector('#clips')) return;
      const now = when(e);
      if (!document.querySelector('#glass.out') || now - shooed < 1500) stop('key');
      else shooed = now;
    },
    true,
  ); // shooed: this Escape has sent the looking glass home, and the next one is for the sound, also while the glass is still on its way
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (APPLE && on) {
        away = true;
        stop('hidden');
      }
      hush(false);
      sleepy();
    } else {
      mend();
      if (away) {
        away = false;
        tell(x < 14 ? FIRST : 'With sound?', 4);
      }
    }
  }); // who leaves the page on an iPhone finds the sound off: it would take the sound from whatever the reader has put on meanwhile
  const picture = new Image(),
    paint = (n = 0) => {
      picture.src = 'img/key.webp?v=c632653b' + (n ? '#' + n : '');
      picture.decode().then(
        () => {
          key.hidden = false;
          show(0);
          stand();
          shown = null;
          key.classList.remove('out');
          nextFrame(() => nextFrame(stand));
          rested();
        },
        () => {
          if (n < 20) setTimeout(paint, Math.min(30000, 3000 * 1.8 ** n), n + 1);
        },
      );
    };
  paint();

  window.__key = () => ({
    on,
    kept,
    x: +x.toFixed(1),
    sound: ctx?.state || 'none',
    wound: !!box?.on,
    hush: helper ? (helper.error ? 'error ' + helper.error.code : helper.paused ? 'paused' : +helper.currentTime.toFixed(1)) : 'none',
    lost,
    peep,
  }); // for tests
  return {
    at(to) {
      if (to !== x) {
        x = to;
        rested();
        if (on) {
          const n = performance.now();
          drowsy();
          if (ctx?.state === 'suspended' && !document.hidden && n - woken > 900) {
            woken = n;
            mend();
          }
        }
      }
      if (on && box && ctx.state === 'running') box.at(to);
      stand();
      if (!spinning && shown && !calm.matches) show((to * TURNS * Math.round((page.last * 2) / TURNS)) / page.last, true);
    }, // whole turns: it shows its bow on the first and on the last screen, and it never comes to rest on its thin side
    found(name, i, all) {
      if (on) box?.found(name === 'pig' && x > 596 ? 'pig 2' : name, i, all);
    },
    clip(n) {
      copies = n;
      if (!n) box?.clip(0);
      else if (on && !lost)
        sound().then((ok) => {
          if (ok && copies === n) box?.clip(n);
        });
    }, // the paper clip makes copies of itself: a small sound for every doubling, and after Stop none (0), also when the sound had to wake up first
    paper() {
      if (on && !lost)
        sound().then((ok) => {
          if (ok) box?.paper();
        });
    }, // a clue falls into the case file, or somebody opens that. The sound may have to wake up first
  };
}
