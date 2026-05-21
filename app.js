(() => {
  const menuBtn = document.getElementById('menuBtn');
  const mobileNav = document.getElementById('mobileNav');

  const API_BASE = 'http://localhost:8080';
  const LS_PATIENT_ID = 'ohms_patient_id';
  const LS_PATIENT_NAME = 'ohms_patient_name';
  const LS_PATIENT_PHONE = 'ohms_patient_phone';

  const setMobileNav = (open) => {
    if (!menuBtn || !mobileNav) return;
    menuBtn.setAttribute('aria-expanded', String(open));
    mobileNav.setAttribute('aria-hidden', String(!open));
    mobileNav.style.display = open ? 'block' : 'none';
  };

  if (menuBtn && mobileNav) {
    setMobileNav(false);

    menuBtn.addEventListener('click', () => {
      const open = menuBtn.getAttribute('aria-expanded') !== 'true';
      setMobileNav(open);
    });

    mobileNav.addEventListener('click', (e) => {
      const target = e.target;
      if (target && target.closest('a')) {
        setMobileNav(false);
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') setMobileNav(false);
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 680) setMobileNav(false);
    });
  }

  const el = (id) => document.getElementById(id);
  const safeText = (node, value) => {
    if (!node) return;
    node.textContent = value;
  };

  const api = async (path, options) => {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: {
        'Content-Type': 'application/json',
      },
      ...options,
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(text || `HTTP ${res.status}`);
    }
    return res.json();
  };

  const getPatient = () => {
    const patientId = localStorage.getItem(LS_PATIENT_ID);
    const fullName = localStorage.getItem(LS_PATIENT_NAME);
    const phone = localStorage.getItem(LS_PATIENT_PHONE);
    return patientId && fullName && phone ? { patientId, fullName, phone } : null;
  };

  const showRegisterSection = (show) => {
    const modal = el('loginModal');
    if (!modal) return;
    modal.setAttribute('aria-hidden', show ? 'false' : 'true');
  };



  const refreshQueue = async () => {
    const box = el('queueBox');
    if (!box) return;
    try {
      const data = await api('/api/queue/emergency', { method: 'GET' });
      const items = data.items || [];
      if (!items.length) {
        box.textContent = 'No emergency patients in queue.';
        return;
      }
      box.innerHTML = items
        .map((it, idx) => `${idx + 1}. ${it.patientName} (Disease: ${it.disease})`)
        .join('\n');
      box.style.whiteSpace = 'pre-line';
    } catch {
      box.textContent = 'Backend not running. Start backend to see FIFO queue.';
    }
  };

  const refreshBeds = async () => {
    const body = el('bedsTbody');
    if (!body) return;
    try {
      const data = await api('/api/beds', { method: 'GET' });
      const beds = data.beds || [];
      body.innerHTML = '';
      beds.forEach((b) => {
        const tr = document.createElement('tr');
        const status = b.empty ? '<span class="badge ok">Empty</span>' : '<span class="badge no">Occupied</span>';
        tr.innerHTML = `<td>${b.ward}</td><td>${b.bedNumber}</td><td>${status}</td>`;
        body.appendChild(tr);
      });
      if (!beds.length) body.innerHTML = '<tr><td colspan="3">No bed data.</td></tr>';
    } catch {
      body.innerHTML = '<tr><td colspan="3">Backend not running. Start backend to see bed report.</td></tr>';
    }
  };

  const refreshDoctors = async () => {
    const body = el('doctorsTbody');
    if (!body) return;
    try {
      const data = await api('/api/doctors', { method: 'GET' });
      const doctors = data.doctors || [];
      body.innerHTML = '';
      doctors.forEach((d) => {
        const tr = document.createElement('tr');
        const status = d.available ? '<span class="badge ok">Available</span>' : '<span class="badge no">Unavailable</span>';
        tr.innerHTML = `<td>${d.name}</td><td>${d.specialization}</td><td>${d.phone}</td><td>${status}</td>`;
        body.appendChild(tr);
      });
      if (!doctors.length) body.innerHTML = '<tr><td colspan="4">No doctors available.</td></tr>';
    } catch {
      body.innerHTML = '<tr><td colspan="4">Backend not running. Start backend to see doctor list.</td></tr>';
    }
  };

  const refreshRecords = async () => {
    const box = el('recordsBox');
    if (!box) return;
    const patient = getPatient();
    if (!patient) {
      box.textContent = 'Register first to see records.';
      return;
    }
    try {
      const data = await api(`/api/records?patientId=${encodeURIComponent(patient.patientId)}`, { method: 'GET' });
      const records = data.records || [];
      if (!records.length) {
        box.textContent = 'No records yet. (Auto-generates every 24h; you can also trigger from backend.)';
        return;
      }
      box.innerHTML = records
        .map((r) => `• ${new Date(r.createdAt).toLocaleString()} - ${r.summary}`)
        .join('\n');
      box.style.whiteSpace = 'pre-line';
    } catch {
      box.textContent = 'Backend not running. Start backend to see 24h records.';
    }
  };

  const registerFlow = () => {
    const form = el('registerForm');
    if (!form) return;

    // If 'Go Live From Here' is clicked, show modal if not registered, otherwise scroll to appointments.
    const goLiveBtn = el('goLiveBtn');
    if (goLiveBtn) {
      goLiveBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const patient = getPatient();
        if (!patient) {
          showRegisterSection(true);
        } else {
          const targetSection = document.querySelector('#section-appointments');
          if (targetSection) targetSection.scrollIntoView({ behavior: 'smooth' });
        }
      });
    }

    // Modal click-off handler to close it
    const modal = el('loginModal');
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          showRegisterSection(false);
        }
      });
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fullName = (el('fullName')?.value || '').trim();
      const phone = (el('phone')?.value || '').trim();
      const err = el('registerError');
      if (err) err.textContent = '';

      if (!fullName || fullName.length < 3) {
        if (err) err.textContent = 'Please enter your full name.';
        return;
      }
      if (!/^\d{10}$/.test(phone)) {
        if (err) err.textContent = 'Please enter a valid 10-digit phone number.';
        return;
      }

      try {
        const data = await api('/api/register', {
          method: 'POST',
          body: JSON.stringify({ fullName, phone }),
        });
        localStorage.setItem(LS_PATIENT_ID, data.patientId);
        localStorage.setItem(LS_PATIENT_NAME, fullName);
        localStorage.setItem(LS_PATIENT_PHONE, phone);
        showRegisterSection(false);
        await refreshRecords();
      } catch {
        if (err) err.textContent = 'Backend not running. Please start backend then register.';
      }
    });
  };

  const appointmentFlow = () => {
    const form = el('appointmentForm');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = el('appointmentMsg');
      if (msg) msg.textContent = '';

      // No registration required; proceed directly

      const patientName = (el('patientName')?.value || '').trim();
      const age = Number(el('age')?.value || 0);
      const disease = (el('disease')?.value || '').trim();
      const emergency = Boolean(el('isEmergency')?.checked);

      // Debug: log values
      console.log('Submitting appointment:', { patientName, age, disease, emergency });

      if (!patientName || patientName.length < 2) {
        console.log('Validation failed: patientName');
        if (msg) msg.textContent = 'Please enter patient name.';
        return;
      }
      if (!age || age < 0) {
        console.log('Validation failed: age');
        if (msg) msg.textContent = 'Please enter valid age.';
        return;
      }
      if (!disease) {
        console.log('Validation failed: disease');
        if (msg) msg.textContent = 'Please enter a disease.';
        return;
      }

      try {
        const patient = getPatient();
        const patientId = patient ? patient.patientId : 'guest-' + Date.now();
        const data = await api('/api/appointments', {
          method: 'POST',
          body: JSON.stringify({
            patientId: patientId,
            patientName,
            age,
            disease,
            emergency,
          }),
        });

        safeText(el('assignedDoctorName'), data.doctor?.name || '—');
        safeText(el('assignedDoctorPhone'), data.doctor?.phone || '—');
        safeText(el('assignedDoctorSpec'), data.doctor?.specialization || '—');
        safeText(el('assignedDisease'), disease);

        if (msg) {
          msg.textContent = emergency
            ? `Emergency appointment submitted. FIFO token: ${data.emergencyToken}`
            : 'Appointment submitted successfully.';
        }

        await refreshQueue();
        await refreshBeds();
        await refreshRecords();
      } catch {
        if (msg) msg.textContent = 'Backend not running. Please start backend to submit appointment.';
      }
    });
  };

  const themeFlow = () => {
    const btn = el('themeToggle');
    if (!btn) return;

    // Load from localStorage or default to dark
    let currentTheme = localStorage.getItem('ohms_theme') || 'dark';
    document.documentElement.setAttribute('data-theme', currentTheme);
    btn.textContent = currentTheme === 'light' ? '🌙 Dark' : '☀️ Light';

    btn.addEventListener('click', () => {
      currentTheme = currentTheme === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', currentTheme);
      localStorage.setItem('ohms_theme', currentTheme);
      btn.textContent = currentTheme === 'light' ? '🌙 Dark' : '☀️ Light';
    });
  };

  const scrollTopFlow = () => {
    const btn = el('scrollTopBtn');
    if (!btn) return;

    window.addEventListener('scroll', () => {
      if (window.scrollY > 400) {
        btn.classList.add('visible');
      } else {
        btn.classList.remove('visible');
      }
    });

    btn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const init = () => {
    themeFlow();
    registerFlow();
    appointmentFlow();
    scrollTopFlow();
    
    // Initial data fetch
    refreshQueue();
    refreshBeds();
    refreshRecords();
    refreshDoctors();
    
    // Event listeners for refresh buttons
    el('refreshQueue')?.addEventListener('click', refreshQueue);
    el('refreshBeds')?.addEventListener('click', refreshBeds);
    el('refreshRecords')?.addEventListener('click', refreshRecords);
  };

  init();
})();
