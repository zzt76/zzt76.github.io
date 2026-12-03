(() => {
  const select = document.querySelector('#theme-select');
  // The theme UI is omitted while the site is light-only.
  if (select) {
    const themes = ['light', 'dark'];
    let savedTheme;
    try { savedTheme = localStorage.getItem('site-theme'); } catch (error) { /* Storage may be disabled. */ }
    select.value = themes.includes(savedTheme) ? savedTheme : 'system';
    select.closest('label').hidden = false;

    const applyTheme = (theme) => {
      if (themes.includes(theme)) document.documentElement.dataset.theme = theme;
      else delete document.documentElement.dataset.theme;
    };
    select.addEventListener('change', () => {
      applyTheme(select.value);
      try {
        if (select.value === 'system') localStorage.removeItem('site-theme');
        else localStorage.setItem('site-theme', select.value);
      } catch (error) { /* The selection still works for this page. */ }
    });
    // Auto mode follows OS changes through CSS; keep manual choices in sync across tabs.
    window.addEventListener('storage', (event) => {
      if (event.key !== 'site-theme' && event.key !== null) return;
      const theme = themes.includes(event.newValue) ? event.newValue : 'system';
      select.value = theme;
      applyTheme(theme);
    });
  }

  const dialog = document.querySelector('.lightbox');
  const dialogImage = dialog.querySelector('img');
  document.querySelectorAll('[data-lightbox]').forEach((button) => {
    button.addEventListener('click', () => {
      const image = button.querySelector('img');
      dialogImage.src = image.currentSrc || image.src;
      dialogImage.alt = image.alt;
      dialog.querySelector('.lightbox-caption').textContent = image.alt;
      dialog.showModal();
      document.body.classList.add('lightbox-open');
    });
  });
  dialog.querySelector('button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    document.body.classList.remove('lightbox-open');
    dialogImage.removeAttribute('src');
  });

  // Interactive relighting figures (_includes/light-demo.html): one generated 360° environment map per light position.
  // The pointer's spot on the panorama is a light direction (equirectangular: centre = straight ahead, edges = behind
  // the camera, top = up), and the available position nearest to it is shown. The light moves only on a click, tap or
  // drag (or the arrow keys), so visitors can look around the panorama without changing it.
  document.querySelectorAll('[data-light-demo]').forEach((root) => {
    const dir = root.dataset.dir.replace(/\/$/, '');
    const frames = root.dataset.frames.trim().split(/\s+/).map((tag) => {
      const [az, el] = tag.split('_').map(Number);
      return { tag, az, el };
    });
    const levels = [...new Set(frames.map((f) => f.el))].sort((a, b) => a - b);
    const rad = Math.PI / 180;
    const closeness = (f, az, el) => Math.sin(f.el * rad) * Math.sin(el * rad) + Math.cos(f.el * rad) * Math.cos(el * rad) * Math.cos((f.az - az) * rad);
    const nearest = (az, el) => frames.reduce((best, f) => (closeness(f, az, el) > closeness(best, az, el) ? f : best));
    const wrap = (a) => ((a + 540) % 360) - 180;
    let big = false;   // the enlarged view (lightbox) uses the full-resolution frames, env_<tag>_lg.jpg
    const src = (f, large = big) => `${dir}/env_${f.tag}${large ? '_lg' : ''}.jpg`;
    const pos = (az, el) => ({ left: `${50 + az / 3.6}%`, top: `${50 - el / 1.8}%` });

    const pano = root.querySelector('.light-demo-pano');
    const make = (tag, cls) => { const e = document.createElement(tag); e.className = cls; return e; };

    // Two stacked copies of the image, cross-faded once the next frame has decoded.
    const base = root.querySelector('img.light-demo-frame'), top = base.cloneNode();
    top.classList.add('light-demo-layer');
    top.removeAttribute('loading');
    top.alt = '';
    top.style.opacity = '0';
    base.after(top);
    const layers = [base, top];
    let front = 0;

    // Positions behind the camera (azimuth ±180) sit on both edges of the panorama.
    frames.forEach((f) => (Math.abs(f.az) === 180 ? [-180, 180] : [f.az]).forEach((a) => {
      const dot = make('i', 'light-demo-dot'); Object.assign(dot.style, pos(a, f.el)); pano.append(dot);
    }));
    const marker = make('span', 'light-demo-light');
    pano.append(marker);

    // Enlarge button: opens the site's image viewer with this panorama, which stays interactive there.
    const zoom = make('button', 'light-demo-zoom');
    zoom.type = 'button';
    zoom.title = 'Enlarge';
    zoom.setAttribute('aria-label', 'Enlarge the environment map');
    zoom.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>';
    ['pointerdown', 'pointermove'].forEach((type) => zoom.addEventListener(type, (event) => event.stopPropagation()));
    pano.append(zoom);
    const home = pano.parentNode, homeNext = pano.nextSibling;
    const showFrame = () => { layers[front].src = src(current); };
    zoom.addEventListener('click', () => {
      const viewer = dialog.querySelector('.lightbox-image');
      viewer.hidden = true;
      viewer.after(pano);
      const touch = window.matchMedia('(hover: none)').matches;
      dialog.querySelector('.lightbox-caption').textContent = `${touch ? 'Tap' : 'Click'} to move the light. ${root.querySelector('.light-demo-note').textContent}.`;
      big = true;
      showFrame();
      frames.forEach((f) => { new Image().src = src(f, true); });
      dialog.showModal();
      document.body.classList.add('lightbox-open');
      dialog.addEventListener('close', () => {
        home.insertBefore(pano, homeNext);
        viewer.hidden = false;
        big = false;
        showFrame();
        zoom.focus({ preventScroll: true });
      }, { once: true });
    });

    let current = frames.find((f) => f.tag === root.dataset.start) || frames[0];
    let az = current.az, token = 0, markerAz = null;
    const describe = (f) => {
      const side = Math.abs(f.az) >= 135 ? 'behind the camera' : f.az < -15 ? 'on the left' : f.az > 15 ? 'on the right' : 'in front';
      return `Light ${side}: azimuth ${f.az} degrees, elevation ${f.el} degrees`;
    };
    function place(f) {
      const shown = Math.abs(f.az) === 180 ? (az >= 0 ? 180 : -180) : f.az;   // the edge on the pointer's side
      marker.classList.toggle('is-jump', markerAz === null || Math.abs(shown - markerAz) > 180);
      markerAz = shown;
      Object.assign(marker.style, pos(shown, f.el));
      pano.setAttribute('aria-valuenow', f.az);
      pano.setAttribute('aria-valuetext', describe(f));
    }
    function show(f) {
      place(f);
      if (f === current) return;
      current = f;
      const id = ++token, next = layers[1 - front];
      next.src = src(f);
      const swap = () => {
        if (id !== token) return;
        next.style.opacity = '1';
        layers[front].style.opacity = '0';
        front = 1 - front;
      };
      (next.decode ? next.decode() : Promise.resolve()).then(swap, swap);
    }
    place(current);

    // Preload every frame once the figure is near the viewport.
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      frames.forEach((f) => { new Image().src = src(f, false); });
    }, { rootMargin: '300px 0px' });
    observer.observe(root);

    function fromPointer(event) {
      const box = pano.getBoundingClientRect();
      const u = Math.min(Math.max((event.clientX - box.left) / box.width, 0), 1);
      const v = Math.min(Math.max((event.clientY - box.top) / box.height, 0), 1);
      az = (u - 0.5) * 360;
      show(nearest(az, (0.5 - v) * 180));
    }
    pano.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse') pano.setPointerCapture(event.pointerId);   // keep dragging past the edge
      fromPointer(event);
    });
    pano.addEventListener('pointermove', (event) => { if (event.buttons) fromPointer(event); });
    pano.addEventListener('keydown', (event) => {
      const step = { ArrowLeft: [-30, 0], ArrowRight: [30, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key];
      if (!step) return;
      event.preventDefault();
      const level = levels[Math.min(Math.max(levels.indexOf(current.el) + step[1], 0), levels.length - 1)];
      // Keep stepping until a different position comes up (the grid of positions has gaps).
      let f = current, tries = 0;
      az = current.az;
      do { az = wrap(az + step[0]); f = nearest(az, level); } while (f === current && step[0] && ++tries < 12);
      show(f);
    });
  });

  // Interactive UniLight figure (_includes/unilight-demo.html): tabs, retrieval sets, a relighting slider that rotates
  // the target environment map, and generation scenes. Everything changes only on a click, tap, drag or key press.
  document.querySelectorAll('[data-unilight-demo]').forEach((root) => {
    const dir = root.dataset.dir.replace(/\/$/, '');
    const tabs = [...root.querySelectorAll('[role="tab"]')];
    const panels = tabs.map((tab) => document.getElementById(tab.getAttribute('aria-controls')));
    const opened = new Set([0]);
    const onOpen = [];   // per panel: called the first time it is shown (to preload its images)
    const select = (index, focus) => {
      tabs.forEach((tab, i) => {
        tab.setAttribute('aria-selected', i === index);
        tab.tabIndex = i === index ? 0 : -1;
        panels[i].hidden = i !== index;
      });
      if (focus) tabs[index].focus();
      if (!opened.has(index)) { opened.add(index); if (onOpen[index]) onOpen[index](); }
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(i));
      tab.addEventListener('keydown', (event) => {
        const to = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 }[event.key];
        if (to === undefined) return;
        event.preventDefault();
        select((to + tabs.length) % tabs.length, true);
      });
    });
    // Buttons of which exactly one is pressed; choose(button) runs when another one is clicked.
    const group = (buttons, choose) => buttons.forEach((button) => button.addEventListener('click', () => {
      if (button.getAttribute('aria-pressed') === 'true') return;
      buttons.forEach((b) => b.setAttribute('aria-pressed', b === button));
      choose(button);
    }));
    const preload = (urls) => urls.forEach((url) => { new Image().src = url; });
    const [retrieval, relighting, generation] = panels;

    const sets = [...retrieval.querySelectorAll('.ul-retrieval-set')];
    group([...retrieval.querySelectorAll('.ul-chip')], (b) => sets.forEach((set, i) => { set.hidden = i !== Number(b.dataset.set); }));

    const slider = relighting.querySelector('input[type="range"]'), readout = relighting.querySelector('output');
    const [input, env, relit] = ['input', 'env', 'out'].map((part) => relighting.querySelector(`.ul-relight-${part} img`));
    let scene = relighting.dataset.scene;
    const frame = (kind, deg) => `${dir}/relight/${scene}/${kind}_${deg}.jpg`;
    const frames = () => [...Array(36).keys()].flatMap((i) => [frame('env', i * 10), frame('relit', i * 10)]);
    const update = () => {
      const value = Number(slider.value), deg = (value + 360) % 360;   // -180..180 on the slider, 0..350 in the files
      env.src = frame('env', deg);
      relit.src = frame('relit', deg);
      env.alt = `Target lighting: environment map rotated by ${value} degrees`;
      readout.textContent = `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value)}°`;
    };
    slider.addEventListener('input', update);
    group([...relighting.querySelectorAll('.ul-thumb')], (b) => {
      scene = relighting.dataset.scene = b.dataset.scene;
      input.src = `${dir}/relight/${scene}/input.jpg`;
      update();
      preload(frames());
    });
    onOpen[1] = () => preload(frames());

    const scenes = [...generation.querySelectorAll('.ul-generation')];
    group([...generation.querySelectorAll('.ul-thumb')], (b) => scenes.forEach((s) => { s.hidden = s.dataset.scene !== b.dataset.scene; }));
    onOpen[2] = () => preload(scenes.flatMap((s) => [...s.querySelectorAll('img')].map((img) => img.src)));
  });
})();
