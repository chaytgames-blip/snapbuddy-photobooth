(() => {
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const themes = [
    { id: 'peach', name: 'Peachy keen', accent: '#ef8b76', dark: '#d96d60', wash: '#fff0e9', mint: '#e6efe3', swatch: 'linear-gradient(145deg,#f5c9ad,#f4a9a2 55%,#f4d6a7)' },
    { id: 'mint', name: 'Mint condition', accent: '#82a987', dark: '#668a6c', wash: '#edf5eb', mint: '#d9eee2', swatch: 'linear-gradient(145deg,#cce4d1,#9dc8a7 55%,#e1e9bd)' },
    { id: 'berry', name: 'Berry nice', accent: '#a18cc9', dark: '#816ca9', wash: '#f2effb', mint: '#e1d9f1', swatch: 'linear-gradient(145deg,#ddd1f1,#b49bd8 55%,#efc7d6)' },
    { id: 'sunny', name: 'Sunny side', accent: '#e6af4e', dark: '#bc8532', wash: '#fbf2d8', mint: '#eff0d5', swatch: 'linear-gradient(145deg,#f5db92,#edb85f 55%,#e5a18c)' }
  ];
  const frames = [
    { id: 'classic', name: 'Classic strip' },
    { id: 'hearts', name: 'Love notes' },
    { id: 'stars', name: 'Starry eyes' },
    { id: 'clean', name: 'Clean & simple' }
  ];
  const tips = [
    'The best pose is the one that makes you laugh.',
    'Squeeze in close. The camera loves a cuddle.',
    'Try a serious face. See who cracks first.',
    'A little wiggle before the countdown helps.',
    'Give Clicky your best robot impression!',
    'Big props, bigger smiles. Bring your silly hat.'
  ];
  const defaults = { theme: 'peach', frame: 'classic', timer: 3, shots: 4, mirror: true, flash: true, mascot: 'Clicky', setupCompleted: false, checks: {} };
  const saved = (() => { try { return JSON.parse(localStorage.getItem('snapbuddy-settings') || '{}'); } catch { return {}; } })();
  const state = { ...defaults, ...saved, photos: [], stream: null, currentStrip: null, currentName: '', working: false, demo: false, enterHeld: false };
  let holdCapturePromise = null;
  let toastTimer;

  function saveState() {
    const { photos, stream, currentStrip, working, demo, enterHeld, ...settings } = state;
    try { localStorage.setItem('snapbuddy-settings', JSON.stringify(settings)); } catch { /* Keep the booth usable if storage is disabled. */ }
  }
  function toast(message, ms = 2900) {
    const box = $('#toast');
    box.textContent = message;
    box.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove('show'), ms);
  }
  function navigate(page) {
    $$('.page-view').forEach(el => el.classList.toggle('active', el.id === `page-${page}`));
    $$('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.page === page));
    const titles = { booth: 'Booth', gallery: 'Gallery', looks: 'Looks & frames', setup: 'Studio setup' };
    $('#pageTitle').textContent = titles[page] || 'Booth';
    if (page === 'gallery') refreshGallery();
    if (page === 'setup') updateSummary();
    if (page === 'looks') renderLooks();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function applyTheme() {
    const theme = themes.find(t => t.id === state.theme) || themes[0];
    const root = document.documentElement;
    root.style.setProperty('--accent', theme.accent);
    root.style.setProperty('--accent-dark', theme.dark);
    root.style.setProperty('--accent-wash', theme.wash);
    root.style.setProperty('--theme-accent', theme.accent);
    root.style.setProperty('--theme-wash', theme.wash);
    root.style.setProperty('--theme-mint', theme.mint);
    renderLooks();
    updateSummary();
  }
  function applyFrame() {
    const stage = $('#cameraStage');
    frames.forEach(f => stage.classList.toggle(`frame-${f.id}`, f.id === state.frame));
    $$('.frame-card').forEach(el => el.classList.toggle('selected', el.dataset.frame === state.frame));
    updateSummary();
  }
  function renderLooks() {
    const themeGrid = $('#themeGrid');
    if (themeGrid) {
      themeGrid.innerHTML = '';
      themes.forEach(theme => {
        const card = document.createElement('button');
        card.className = `theme-card${theme.id === state.theme ? ' selected' : ''}`;
        card.dataset.theme = theme.id;
        card.innerHTML = `<div class="theme-swatch" style="background:${theme.swatch}"><span class="swatch-circles"></span><span class="swatch-card">✦</span></div><span class="theme-name">${theme.name}<i class="theme-check">✓</i></span>`;
        card.addEventListener('click', () => chooseTheme(theme.id));
        themeGrid.append(card);
      });
    }
    const frameGrid = $('#frameGrid');
    if (frameGrid) {
      frameGrid.innerHTML = '';
      frames.forEach(frame => {
        const card = document.createElement('button');
        card.className = `frame-card${frame.id === state.frame ? ' selected' : ''}`;
        card.dataset.frame = frame.id;
        card.innerHTML = `<span class="frame-sample ${frame.id}"></span><b>${frame.name}</b>`;
        card.addEventListener('click', () => chooseFrame(frame.id));
        frameGrid.append(card);
      });
    }
    const wizard = $('#wizardThemes');
    if (wizard) {
      wizard.innerHTML = '';
      themes.forEach(theme => {
        const button = document.createElement('button');
        button.className = `wizard-theme${theme.id === state.theme ? ' selected' : ''}`;
        button.dataset.theme = theme.id;
        button.innerHTML = `<i style="background:${theme.swatch}"></i>${theme.name}`;
        button.addEventListener('click', () => {
          state.theme = theme.id;
          applyTheme();
          $$('.wizard-theme').forEach(el => el.classList.toggle('selected', el.dataset.theme === theme.id));
          saveState();
        });
        wizard.append(button);
      });
    }
  }
  function chooseTheme(id) { state.theme = id; applyTheme(); saveState(); }
  function chooseFrame(id) { state.frame = id; applyFrame(); saveState(); }
  function updateSummary() {
    const theme = themes.find(t => t.id === state.theme) || themes[0];
    const frame = frames.find(f => f.id === state.frame) || frames[0];
    const timer = `${state.timer} ${state.timer === 1 ? 'second' : 'seconds'}`;
    const shots = `${state.shots} ${state.shots === 1 ? 'photo' : 'photos'}`;
    $('#sessionModeText').textContent = state.shots === 1 ? 'a one-shot portrait' : state.shots === 3 ? 'a three-photo strip' : 'a classic photo strip';
    $('#countdownSettingLabel').textContent = timer;
    $('#shotSettingLabel').textContent = shots;
    $('#summaryTheme').textContent = theme.name;
    $('#summaryFrame').textContent = frame.name;
    $('#summaryTimer').textContent = timer;
    $('#summaryShots').textContent = shots;
    $('#sidebarMascotName').textContent = `Meet ${state.mascot || 'Clicky'}!`;
  }
  function syncControls() {
    $$('#timerOptions button').forEach(b => b.classList.toggle('selected', Number(b.dataset.timer) === Number(state.timer)));
    $$('#shotOptions button').forEach(b => b.classList.toggle('selected', Number(b.dataset.shots) === Number(state.shots)));
    $('#mirrorToggle').classList.toggle('on', !!state.mirror);
    $('#mirrorToggle').setAttribute('aria-checked', String(!!state.mirror));
    $('#flashToggle').classList.toggle('on', !!state.flash);
    $('#flashToggle').setAttribute('aria-checked', String(!!state.flash));
    $('#cameraStage').classList.toggle('mirrored', !!state.mirror);
    $('#mascotNameInput').value = state.mascot || 'Clicky';
    $$('[data-check]').forEach(box => { box.checked = !!state.checks[box.dataset.check]; });
    updateSummary();
  }
  function showWizard() {
    setWizardStep(0);
    $('#onboardingModal').classList.remove('hidden');
  }
  function hideWizard() {
    $('#onboardingModal').classList.add('hidden');
    state.setupCompleted = true;
    saveState();
  }
  function setWizardStep(n) {
    $$('.onboarding-page').forEach(el => el.classList.toggle('active', Number(el.dataset.step) === n));
    $$('.progress-step').forEach((el, i) => el.classList.toggle('active', i <= n));
  }
  function setPreset(preset) {
    const presets = { party: { shots: 4, timer: 3 }, quick: { shots: 1, timer: 3 }, slow: { shots: 3, timer: 10 } };
    Object.assign(state, presets[preset] || presets.party);
    syncControls();
    saveState();
  }
  async function startCamera() {
    if (state.stream && state.stream.active) return true;
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        state.stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false });
        const video = $('#cameraVideo');
        video.srcObject = state.stream;
        await video.play();
        state.cameraBackend = 'webcam';
        $('#cameraStage').classList.add('camera-live');
        $('#cameraStatus').textContent = 'CAMERA READY';
        $('#cameraHint').textContent = 'Looking good! Your camera stays on this device.';
        $('#cameraCheck').innerHTML = '<span class="button-icon">✓</span> Camera ready';
        return true;
      } catch { /* A CSI camera may not be exposed as a Chromium webcam. */ }
    }
    try {
      const first = await csiStill();
      const preview = $('#csiPreview');
      preview.hidden = false;
      preview.src = first;
      $('#cameraStage').classList.add('camera-live', 'csi-live');
      $('#cameraStatus').textContent = 'ARDUCAM READY';
      $('#cameraHint').textContent = 'Arducam CSI preview is running through rpicam.';
      $('#cameraCheck').innerHTML = '<span class="button-icon">✓</span> Camera ready';
      state.cameraBackend = 'csi';
      let refreshing = false;
      state.csiTimer = setInterval(async () => {
        if (refreshing) return;
        refreshing = true;
        try { preview.src = await csiStill(); } catch { /* Keep the last good preview frame. */ }
        refreshing = false;
      }, 1600);
      return true;
    } catch {
      $('#cameraStatus').textContent = 'CAMERA NOT FOUND';
      $('#cameraHint').textContent = 'Check the Arducam ribbon cable and sensor in rpicam.';
      toast('I couldn’t see a camera. Check the ribbon cable and camera connection.');
      return false;
    }
  }
  function soundBeep() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine'; osc.frequency.value = 720; gain.gain.value = .075;
      osc.connect(gain); gain.connect(ctx.destination); osc.start();
      gain.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + .12);
      osc.stop(ctx.currentTime + .12);
      setTimeout(() => ctx.close(), 200);
    } catch { /* Audio is optional. */ }
  }
  function wait(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
  async function csiStill() {
    const response = await fetch(`/api/camera/snapshot?t=${Date.now()}`, { cache: 'no-store' });
    if (!response.ok) throw new Error('CSI camera capture failed');
    const blob = await response.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
  async function captureFrame() {
    if (state.cameraBackend === 'csi') return csiStill();
    const video = $('#cameraVideo');
    const w = video.videoWidth || 1280;
    const h = video.videoHeight || 720;
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (state.mirror) { ctx.translate(w, 0); ctx.scale(-1, 1); }
    ctx.drawImage(video, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', .9);
  }
  async function countdownForShot(index) {
    $('#shotProgress').textContent = state.shots > 1 ? `PHOTO ${index + 1} OF ${state.shots}` : 'YOUR PHOTO IS COMING UP';
    const overlay = $('#countdownOverlay');
    const count = $('#countdownNumber');
    overlay.classList.add('show');
    for (let n = state.timer; n > 0; n--) {
      count.textContent = String(n);
      soundBeep();
      await wait(1000);
    }
    overlay.classList.remove('show');
    if (state.flash) {
      const flash = $('#flashOverlay');
      flash.classList.remove('flash');
      void flash.offsetWidth;
      flash.classList.add('flash');
    }
    await wait(100);
  }
  function imageFromDataUrl(dataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = dataUrl;
    });
  }
  function cropToFill(ctx, img, x, y, w, h) {
    const ratio = Math.max(w / img.width, h / img.height);
    const sw = w / ratio; const sh = h / ratio;
    const sx = (img.width - sw) / 2; const sy = (img.height - sh) / 2;
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }
  async function composeStrip(snaps) {
    const width = 620, pad = 25, gap = 15, photoH = 320, header = 93, footer = 78;
    const height = pad * 2 + header + snaps.length * photoH + Math.max(0, snaps.length - 1) * gap + footer;
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');
    const theme = themes.find(t => t.id === state.theme) || themes[0];
    ctx.fillStyle = '#fffaf0'; ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = theme.wash; ctx.fillRect(0, 0, width, header + pad);
    ctx.fillStyle = theme.dark;
    ctx.font = 'bold 17px Trebuchet MS, Arial'; ctx.textAlign = 'center';
    ctx.fillText((state.mascot || 'CLICKY').toUpperCase() + '’S HAPPY LITTLE PHOTOBOOTH', width / 2, 48);
    ctx.fillStyle = '#827d72'; ctx.font = '13px Trebuchet MS, Arial';
    ctx.fillText(new Date().toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }), width / 2, 72);
    const x = pad, photoW = width - pad * 2;
    let y = header + pad;
    for (let i = 0; i < snaps.length; i++) {
      const img = await imageFromDataUrl(snaps[i]);
      ctx.save();
      ctx.shadowColor = '#44382422'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
      ctx.fillStyle = '#fff'; ctx.fillRect(x - 3, y - 3, photoW + 6, photoH + 6);
      ctx.restore();
      cropToFill(ctx, img, x, y, photoW, photoH);
      if (state.frame === 'hearts') {
        ctx.fillStyle = '#fff7f3e6'; ctx.fillRect(x, y, photoW, 31);
        ctx.fillStyle = '#c76b7a'; ctx.font = 'bold 17px Trebuchet MS, Arial'; ctx.textAlign = 'left'; ctx.fillText('♡   LOVE THIS MOMENT   ♡', x + 13, y + 21);
      } else if (state.frame === 'stars') {
        ctx.fillStyle = '#fff7e9e6'; ctx.fillRect(x, y, photoW, 31);
        ctx.fillStyle = '#ac8436'; ctx.font = 'bold 17px Trebuchet MS, Arial'; ctx.textAlign = 'left'; ctx.fillText('✦   LITTLE STAR ENERGY   ✦', x + 13, y + 21);
      } else if (state.frame === 'clean') {
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.strokeRect(x + 6, y + 6, photoW - 12, photoH - 12);
      }
      y += photoH + gap;
    }
    y += 1;
    ctx.fillStyle = theme.dark; ctx.font = 'bold 16px Trebuchet MS, Arial'; ctx.textAlign = 'center';
    ctx.fillText('MADE WITH A SMILE  ✦  KEPT WITH LOVE', width / 2, y + 27);
    return canvas.toDataURL('image/png');
  }
  async function runSession() {
    if (state.working) return;
    const ready = await startCamera();
    if (!ready) return;
    state.working = true;
    $('#startSession').disabled = true;
    $('#startSession').innerHTML = '<span>Getting ready…</span><span class="button-arrow">✦</span>';
    const snaps = [];
    try {
      for (let i = 0; i < state.shots; i++) {
        await countdownForShot(i);
        snaps.push(await captureFrame());
        if (i < state.shots - 1) await wait(650);
      }
      state.currentStrip = await composeStrip(snaps);
      state.currentName = `snapbuddy-${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
      $('#resultImage').src = state.currentStrip;
      $('#resultCopy').textContent = `${state.shots} ${state.shots === 1 ? 'photo' : 'photos'} · ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · Made with ${state.mascot || 'Clicky'}`;
      $('#resultModal').classList.remove('hidden');
      $('#shotProgress').textContent = 'THAT’S A KEEPER!';
    } catch (err) {
      console.error(err);
      toast('Oops, that photo got away. Check the camera and try again.');
    } finally {
      state.working = false;
      $('#startSession').disabled = false;
      $('#startSession').innerHTML = '<span>Let’s take pics</span><span class="button-arrow">→</span>';
    }
  }
  function downloadData(dataUrl, name) {
    const link = document.createElement('a');
    link.href = dataUrl; link.download = name; link.click();
  }
  async function saveCurrentStrip() {
    if (!state.currentStrip) return;
    const button = $('#savePhoto');
    button.disabled = true;
    button.textContent = 'Saving your keepsake…';
    try {
      const response = await fetch('/api/photos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image: state.currentStrip, name: state.currentName }) });
      if (!response.ok) throw new Error('Local photo folder is not available');
      const result = await response.json();
      state.photos.unshift(result);
      toast('Saved on your Raspberry Pi. This one’s yours!');
    } catch {
      downloadData(state.currentStrip, state.currentName);
      state.photos.unshift({ name: state.currentName, url: state.currentStrip, created: new Date().toISOString() });
      toast('Downloaded your photo strip. It’s ready to keep!');
    } finally {
      button.disabled = false;
      button.innerHTML = 'Save my photos <span class="button-arrow">↓</span>';
      updateGalleryCount();
    }
  }
  async function printCurrentStripOnD21() {
    if (!state.currentStrip) return;
    const button = $('#printPhoto');
    button.disabled = true;
    button.textContent = 'Sending to Clicky’s printer…';
    try {
      const response = await fetch('/api/printer/d21', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: state.currentStrip })
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.message || 'Printer did not finish the job.');
      toast('Your photo strip is on its way to the D21!');
    } catch (error) {
      const message = String(error?.message || 'Check that the D21 is on and nearby.');
      toast(message.includes('Printer not found') ? 'Turn on the D21 and try again.' : `Couldn’t print: ${message.slice(0, 110)}`);
    } finally {
      button.disabled = false;
      button.textContent = 'Print on D21';
    }
  }
  async function runHeldCaptureLoop() {
    if (state.working) return;
    if (!(await startCamera())) { state.enterHeld = false; return; }
    while (state.enterHeld && $('#page-booth').classList.contains('active')) {
      state.working = true;
      $('#shotProgress').textContent = 'SMILE! CAPTURING…';
      try {
        if (state.flash) {
          const flash = $('#flashOverlay');
          flash.classList.remove('flash');
          void flash.offsetWidth;
          flash.classList.add('flash');
        }
        const image = await composeStrip([await captureFrame()]);
        const name = `snapbuddy-${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
        const savedResponse = await fetch('/api/photos', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image, name })
        });
        if (!savedResponse.ok) throw new Error('Could not save this photo on the booth computer.');
        const saved = await savedResponse.json();
        state.currentStrip = image;
        state.currentName = name;
        state.photos.unshift(saved);
        updateGalleryCount();

        $('#shotProgress').textContent = 'SENDING TO THE D21…';
        const printResponse = await fetch('/api/printer/d21', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image })
        });
        const result = await printResponse.json();
        if (!printResponse.ok || !result.ok) throw new Error(result.message || 'The D21 did not finish printing.');
        $('#shotProgress').textContent = 'PHOTO PRINTED · HOLD ENTER FOR ANOTHER';
        toast('Printed! The D21 cools for 6 seconds before the next photo.', 3800);
      } catch (error) {
        console.error(error);
        $('#shotProgress').textContent = 'READY FOR YOUR NEXT SNAP';
        toast(`Capture stopped: ${String(error?.message || 'check the camera and D21').slice(0, 125)}`, 4300);
        state.enterHeld = false;
      } finally {
        state.working = false;
      }
    }
    if (!state.enterHeld) $('#shotProgress').textContent = 'READY FOR YOUR NEXT SNAP';
  }
  function editableTarget(target) {
    return target instanceof Element && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
  }
  function releaseEnterCapture() { state.enterHeld = false; }
  document.addEventListener('keydown', event => {
    if (event.code !== 'Enter' || event.repeat || event.ctrlKey || event.altKey || event.metaKey || editableTarget(event.target)) return;
    if (!$('#onboardingModal').classList.contains('hidden') || !$('#resultModal').classList.contains('hidden')) return;
    if (!$('#page-booth').classList.contains('active')) return;
    event.preventDefault();
    state.enterHeld = true;
    if (!holdCapturePromise) {
      holdCapturePromise = runHeldCaptureLoop().finally(() => { holdCapturePromise = null; });
    }
  });
  document.addEventListener('keyup', event => { if (event.code === 'Enter') releaseEnterCapture(); });
  window.addEventListener('blur', releaseEnterCapture);
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseEnterCapture(); });
  function updateGalleryCount() {
    const n = state.photos.length;
    $('#galleryCount').textContent = String(n);
    $('#allCount').textContent = String(n);
  }
  async function refreshGallery() {
    try {
      const response = await fetch('/api/photos');
      if (response.ok) {
        const photos = await response.json();
        state.photos = [...photos, ...state.photos.filter(p => p.url?.startsWith('data:'))];
      }
    } catch { /* Browsing local in-memory photos still works offline. */ }
    renderGallery();
  }
  function renderGallery() {
    const grid = $('#galleryGrid');
    const photos = [...state.photos].sort((a, b) => new Date(b.created || 0) - new Date(a.created || 0));
    updateGalleryCount();
    if (!photos.length) {
      grid.innerHTML = '<div class="empty-gallery"><div class="empty-art"><img src="mascot.svg" alt=""></div><h2>Your gallery is waiting to get happy.</h2><p>Take your first set of snaps and they’ll show up here.</p><button class="button button-primary" data-go="booth">Let’s make a memory <span class="button-arrow">→</span></button></div>';
      $('[data-go="booth"]', grid).addEventListener('click', () => navigate('booth'));
      return;
    }
    grid.innerHTML = '';
    photos.forEach(photo => {
      const card = document.createElement('article');
      card.className = 'photo-card';
      const img = document.createElement('img');
      img.src = photo.url || `/photos/${encodeURIComponent(photo.name)}`;
      img.alt = `SnapBuddy photo strip from ${new Date(photo.created || Date.now()).toLocaleDateString()}`;
      const info = document.createElement('div'); info.className = 'photo-card-info';
      const labels = document.createElement('div');
      const label = document.createElement('b'); label.textContent = 'A happy little moment';
      const date = document.createElement('small'); date.textContent = new Date(photo.created || Date.now()).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
      labels.append(label, date);
      const actions = document.createElement('div'); actions.className = 'photo-card-actions';
      const download = document.createElement('button'); download.className = 'mini-action'; download.title = 'Save this photo'; download.textContent = '↓';
      download.addEventListener('click', () => { if (photo.url?.startsWith('data:')) downloadData(photo.url, photo.name); else { const a = document.createElement('a'); a.href = photo.url || `/photos/${encodeURIComponent(photo.name)}`; a.download = photo.name; a.click(); } });
      const print = document.createElement('button'); print.className = 'mini-action'; print.title = 'Print this photo'; print.textContent = '▤'; print.addEventListener('click', () => printImage(img.src));
      actions.append(download, print); info.append(labels, actions); card.append(img, info); grid.append(card);
    });
  }
  function printImage(src) {
    const win = window.open('', '_blank', 'width=720,height=900');
    if (!win) { toast('Allow pop-ups in Chromium to print a keepsake.'); return; }
    const safeSrc = src.replaceAll('"', '&quot;');
    win.document.write(`<!doctype html><html><head><title>SnapBuddy keepsake</title><style>body{margin:0;display:grid;place-items:center;min-height:100vh;background:#fff;font-family:Arial}img{max-width:95vw;max-height:95vh;object-fit:contain}@media print{img{max-height:95vh}}</style></head><body><img src="${safeSrc}" onload="setTimeout(()=>window.print(),250)"></body></html>`);
    win.document.close();
  }
  function openHelp() { toast('Tip: check camera access first, then let Clicky count you in. Photos stay on this Pi.', 4300); }

  // Main navigation and setup choices.
  $$('.nav-item').forEach(button => button.addEventListener('click', () => navigate(button.dataset.page)));
  $$('[data-go]').forEach(button => button.addEventListener('click', () => navigate(button.dataset.go)));
  $('#openSetup').addEventListener('click', () => navigate('setup'));
  $('#helpButton').addEventListener('click', openHelp);
  $('#helpLink').addEventListener('click', openHelp);
  $('#newTip').addEventListener('click', () => { const previous = $('#tipText').textContent; let next = previous; while (next === previous) next = tips[Math.floor(Math.random() * tips.length)]; $('#tipText').textContent = next; });
  $('#cameraCheck').addEventListener('click', startCamera);
  $('#startSession').addEventListener('click', runSession);
  $('#flipCamera').addEventListener('click', () => { state.mirror = !state.mirror; $('#cameraStage').classList.toggle('mirrored', state.mirror); $('#mirrorToggle').classList.toggle('on', state.mirror); $('#mirrorToggle').setAttribute('aria-checked', String(state.mirror)); saveState(); toast(state.mirror ? 'Mirror view on — lookin’ good!' : 'Mirror view off.'); });
  $$('#timerOptions button').forEach(button => button.addEventListener('click', () => { state.timer = Number(button.dataset.timer); syncControls(); saveState(); }));
  $$('#shotOptions button').forEach(button => button.addEventListener('click', () => { state.shots = Number(button.dataset.shots); syncControls(); saveState(); }));
  $('#mirrorToggle').addEventListener('click', () => { state.mirror = !state.mirror; syncControls(); saveState(); });
  $('#flashToggle').addEventListener('click', () => { state.flash = !state.flash; syncControls(); saveState(); });
  $$('[data-check]').forEach(box => box.addEventListener('change', () => { state.checks[box.dataset.check] = box.checked; saveState(); }));
  $('#saveMascotName').addEventListener('click', () => { state.mascot = $('#mascotNameInput').value.trim().slice(0, 18) || 'Clicky'; $('#mascotNameInput').value = state.mascot; updateSummary(); saveState(); toast(`${state.mascot} is ready for the spotlight!`); });
  $('#reopenOnboarding').addEventListener('click', showWizard);

  // First-run tour.
  $$('[data-next]').forEach(button => button.addEventListener('click', () => {
    const active = $('.onboarding-page.active');
    const step = Number(active.dataset.step);
    if (step === 1) setWizardStep(2);
    else if (step === 0) setWizardStep(1);
  }));
  $$('[data-back]').forEach(button => button.addEventListener('click', () => { const step = Number($('.onboarding-page.active').dataset.step); setWizardStep(Math.max(0, step - 1)); }));
  $$('.wizard-option').forEach(button => button.addEventListener('click', () => {
    $$('.wizard-option').forEach(el => el.classList.toggle('selected', el === button));
    setPreset(button.dataset.preset);
  }));
  $('#finishOnboarding').addEventListener('click', () => { hideWizard(); navigate('booth'); startCamera(); toast(`All set! ${state.mascot} is ready when you are.`); });
  $('#skipOnboarding').addEventListener('click', () => { hideWizard(); navigate('booth'); startCamera(); });
  $('#closeOnboarding').addEventListener('click', () => { hideWizard(); navigate('booth'); startCamera(); });

  // Keepsake actions.
  $('#savePhoto').addEventListener('click', saveCurrentStrip);
  $('#printPhoto').addEventListener('click', printCurrentStripOnD21);
  $('#closeResult').addEventListener('click', () => $('#resultModal').classList.add('hidden'));
  $('#againButton').addEventListener('click', () => { $('#resultModal').classList.add('hidden'); runSession(); });
  $$('.filter-button').forEach(button => button.addEventListener('click', () => {
    $$('.filter-button').forEach(el => el.classList.toggle('selected', el === button));
    toast(button.dataset.filter === 'strips' ? 'All saved keepsakes are photo strips.' : 'Showing every saved photo.');
  }));

  // Startup.
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(new Date());
  const greetings = { Monday: 'Make it a bright Monday', Tuesday: 'A terrific Tuesday', Wednesday: 'A wonderful Wednesday', Thursday: 'A happy Thursday', Friday: 'It’s Friday, let’s go', Saturday: 'A sunny Saturday', Sunday: 'A slow, lovely Sunday' };
  $('#todayLabel').textContent = greetings[weekday] || 'A lovely day';
  state.checks = state.checks || {};
  syncControls(); applyTheme(); applyFrame(); renderLooks();
  refreshGallery();
  if (!state.setupCompleted) showWizard();
  else startCamera();
})();

