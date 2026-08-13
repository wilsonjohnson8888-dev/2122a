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
  let last = null;

  function penStyle() {
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#101828';
    ctx.fillStyle = '#101828';
  }

  // Match the bitmap to the CSS box (and device pixels), otherwise strokes land
  // offset from the pointer. Resizing the bitmap wipes both pixels and context
  // state, so preserve any existing ink and re-apply the pen.
  function sizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const dpr = window.devicePixelRatio || 1;
    const keep = drawn ? canvas.toDataURL('image/png') : null;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    penStyle();
    if (keep) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, rect.width, rect.height);
      img.src = keep;
    }
  }
  sizeCanvas();
  window.addEventListener('resize', sizeCanvas);

  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  function strokeStart(p) {
    drawing = true;
    last = p;
    // A bare tap should still leave ink — real pads count dots.
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1.1, 0, Math.PI * 2);
    ctx.fill();
    drawn = true;
  }
  function strokeMove(p) {
    if (!drawing) return;
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last = p;
    drawn = true;
  }
  const strokeEnd = () => { drawing = false; };

  if (window.PointerEvent) {
    // preventDefault keeps the drag from scrolling/selecting instead of inking.
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic events have no capturable pointer */ }
      strokeStart(pos(e));
    });
    canvas.addEventListener('pointermove', (e) => { e.preventDefault(); strokeMove(pos(e)); });
    canvas.addEventListener('pointerup', strokeEnd);
    canvas.addEventListener('pointercancel', strokeEnd);
  } else {
    // Ancient browsers without pointer events: mouse + touch fallbacks.
    canvas.addEventListener('mousedown', (e) => { e.preventDefault(); strokeStart(pos(e)); });
    canvas.addEventListener('mousemove', (e) => strokeMove(pos(e)));
    window.addEventListener('mouseup', strokeEnd);
    canvas.addEventListener('touchstart', (e) => { e.preventDefault(); strokeStart(pos(e.touches[0])); }, { passive: false });
    canvas.addEventListener('touchmove', (e) => { e.preventDefault(); strokeMove(pos(e.touches[0])); }, { passive: false });
    canvas.addEventListener('touchend', strokeEnd);
  }

  $('sigClear').addEventListener('click', () => {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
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
