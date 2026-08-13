// Veteran intake page: input masking, signature pad, submit to /api/submit.
(() => {
  const $ = (id) => document.getElementById(id);

  // --- input formatting -----------------------------------------------------
  const digits = (s) => s.replace(/\D/g, '');

  $('ssn').addEventListener('input', (e) => {
    const d = digits(e.target.value).slice(0, 9);
    e.target.value = d.length > 5 ? `${d.slice(0, 3)}-${d.slice(3, 5)}-${d.slice(5)}`
      : d.length > 3 ? `${d.slice(0, 3)}-${d.slice(3)}` : d;
  });

  $('ssnToggle').addEventListener('click', () => {
    const ssn = $('ssn');
    ssn.type = ssn.type === 'password' ? 'text' : 'password';
  });

  $('dob').addEventListener('input', (e) => {
    const d = digits(e.target.value).slice(0, 8);
    e.target.value = d.length > 4 ? `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`
      : d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
  });

  $('phone').addEventListener('input', (e) => {
    const d = digits(e.target.value).slice(0, 10);
    e.target.value = d.length > 6 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`
      : d.length > 3 ? `(${d.slice(0, 3)}) ${d.slice(3)}` : d;
  });

  // --- signature pad ---------------------------------------------------------
  const canvas = $('sig');
  const ctx = canvas.getContext('2d');
  let drawn = false;
  let drawing = false;

  // Match the bitmap to the CSS box (and device pixels) once the layout settles,
  // otherwise strokes land offset from the pointer.
  function sizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.scale(dpr, dpr);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#101828';
  }
  sizeCanvas();

  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  canvas.addEventListener('pointerdown', (e) => {
    try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic events have no capturable pointer */ }
    drawing = true;
    const p = pos(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const p = pos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    drawn = true;
  });
  const stop = () => { drawing = false; };
  canvas.addEventListener('pointerup', stop);
  canvas.addEventListener('pointercancel', stop);

  $('sigClear').addEventListener('click', () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawn = false;
  });

  // --- submit ----------------------------------------------------------------
  const errBox = $('errors');
  function showErrors(list) {
    errBox.innerHTML = '<ul>' + list.map((e) => `<li>${e}</li>`).join('') + '</ul>';
    errBox.hidden = false;
    errBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  let pdfBase64 = null;

  $('intake').addEventListener('submit', async (e) => {
    e.preventDefault();
    errBox.hidden = true;

    const branch = document.querySelector('input[name="branch"]:checked')?.value;
    const body = {
      veteran: {
        firstName: $('firstName').value.trim(),
        middleInitial: $('middleInitial').value.trim(),
        lastName: $('lastName').value.trim(),
        ssn: $('ssn').value,
        dob: $('dob').value,
        vaFileNumber: $('vaFileNumber').value.trim(),
        serviceNumber: $('serviceNumber').value.trim(),
        branch,
        street: $('street').value.trim(),
        apt: $('apt').value.trim(),
        city: $('city').value.trim(),
        state: $('state').value.trim().toUpperCase(),
        country: $('country').value.trim(),
        zip: $('zip').value.trim(),
        phone: $('phone').value,
        email: $('email').value.trim(),
      },
      authorizations: {
        firmStaff: $('authFirmStaff').checked,
        sensitiveRecords: $('authSensitive').checked,
        addressChange: $('authAddress').checked,
      },
      signaturePng: drawn ? canvas.toDataURL('image/png') : '',
      website: $('website').value,
    };

    const missing = [];
    if (!branch) missing.push('Please select your branch of service.');
    if (!drawn) missing.push('Please sign in the signature box.');
    if (missing.length) return showErrors(missing);

    const btn = $('submitBtn');
    btn.disabled = true;
    btn.textContent = 'Sending…';
    try {
      const res = await fetch('/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!data.ok) return showErrors(data.errors || ['Something went wrong. Please try again.']);
      pdfBase64 = data.pdf;
      $('intake').hidden = true;
      $('done').hidden = false;
      window.scrollTo({ top: 0 });
    } catch {
      showErrors(['Could not reach the server. Please check your connection and try again.']);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Submit';
    }
  });

  $('downloadBtn').addEventListener('click', () => {
    if (!pdfBase64) return;
    const bytes = Uint8Array.from(atob(pdfBase64), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'VA-21-22a-signed.pdf';
    a.click();
    URL.revokeObjectURL(url);
  });
})();
