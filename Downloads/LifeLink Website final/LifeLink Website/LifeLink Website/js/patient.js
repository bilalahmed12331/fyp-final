/* ==========================================================================
   patient.js — Patient dashboard logic: view switching, donor search,
   blood request submission, AI Assistant chatbot.
   Depends on storage.js, validation.js, auth.js
   ========================================================================== */

(async function initPatientDashboard(){
  const patientUser = await requireRole('patient');
  if(!patientUser) return;

  /* ---------------- Sidebar / view navigation ---------------- */
  const sideNavButtons = document.querySelectorAll('.side-nav button[data-view]');
  const views = document.querySelectorAll('.dash-view');

  function switchView(name){
    views.forEach(v => v.classList.toggle('active', v.id === `view-${name}`));
    sideNavButtons.forEach(b => b.classList.toggle('active', b.dataset.view === name));
    document.getElementById('patientSidebar').classList.remove('open');
    document.getElementById('patientSidebarOverlay').classList.remove('open');
    // Reload accepted requests when switching to accepted view
    if(name === 'accepted'){
      renderAcceptedRequests();
    }
  }
  sideNavButtons.forEach(btn => btn.addEventListener('click', () => switchView(btn.dataset.view)));
  document.querySelectorAll('[data-goto]').forEach(el => el.addEventListener('click', () => switchView(el.dataset.goto)));

  document.getElementById('patientLogoutBtn').addEventListener('click', () => {
    confirmDialog('You will need to log in again to access your dashboard. Continue?', logoutUser, { title:'Log out?', confirmLabel:'Log out' });
  });

  const sidebar = document.getElementById('patientSidebar');
  const overlay = document.getElementById('patientSidebarOverlay');
  document.getElementById('patientTopbarToggle').addEventListener('click', () => { sidebar.classList.add('open'); overlay.classList.add('open'); });
  overlay.addEventListener('click', () => { sidebar.classList.remove('open'); overlay.classList.remove('open'); });

  function initials(name){ return name.split(' ').map(n => n[0]).join('').slice(0,2).toUpperCase(); }

  /* ---------------- Profile / sidebar ---------------- */
  document.getElementById('patientSideAvatar').textContent = initials(patientUser.fullName);
  document.getElementById('patientSideName').textContent = patientUser.fullName;
  document.getElementById('patientSideRole').textContent = patientUser.role;
  document.getElementById('patientHomeName').textContent = patientUser.fullName.split(' ')[0];

  /* ---------------- Requests: home + history tables ---------------- */
  function urgencyBadgeClass(u){ return u.toLowerCase(); }

  async function renderMyRequests(){
    const all = await DB.getRequests();
    const mine = all.filter(r => r.requestedBy === patientUser.email);

    const homeBody = document.getElementById('patientHomeRequestsBody');
    homeBody.innerHTML = mine.length
      ? mine.slice(0,5).map(r => `<tr><td>${r.id}</td><td>${r.bloodGroup}</td><td>${r.hospital}</td><td><span class="badge ${urgencyBadgeClass(r.urgency)}">${r.urgency}</span></td><td><span class="badge ${r.status === 'Open' ? 'open' : 'closed'}">${r.status}</span></td></tr>`).join('')
      : `<tr><td colspan="5" class="empty-state">No requests yet — submit one from the Blood Request tab.</td></tr>`;

    const histBody = document.getElementById('patientMyRequestsBody');
    histBody.innerHTML = mine.length
      ? mine.map(r => `<tr><td>${r.id}</td><td>${r.bloodGroup}</td><td>${r.hospital}</td><td><span class="badge ${urgencyBadgeClass(r.urgency)}">${r.urgency}</span></td><td><span class="badge ${r.status === 'Open' ? 'open' : 'closed'}">${r.status}</span></td></tr>`).join('')
      : `<tr><td colspan="5" class="empty-state">You haven't submitted any requests yet.</td></tr>`;
  }
  await renderMyRequests();

  /* ---------------- Blood Request form ---------------- */
  document.getElementById('patientRequestForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const req = {
      id: uid('REQ'),
      requestedBy: patientUser.email,
      patientName: document.getElementById('patientReqPatientName').value.trim(),
      bloodGroup: document.getElementById('patientReqBloodGroup').value,
      hospital: document.getElementById('patientReqHospital').value.trim(),
      address: document.getElementById('patientReqAddress').value.trim(),
      city: document.getElementById('patientReqCity').value.trim(),
      units: Number(document.getElementById('patientReqUnits').value),
      requiredDate: document.getElementById('patientReqDate').value,
      urgency: document.getElementById('patientReqUrgency').value,
      contact: document.getElementById('patientReqContact').value.trim(),
      notes: document.getElementById('patientReqNotes').value.trim(),
      status: 'Open',
      createdAt: new Date().toISOString()
    };
    if(!req.patientName || !req.bloodGroup || !req.hospital || !req.city || !req.requiredDate || !req.contact){
      showToast('Please fill in all required fields.', 'error');
      return;
    }
    try{
      await DB.addRequest(req);
      showToast(`Request ${req.id} submitted and visible to matching donors.`, 'success');
      e.target.reset();
      document.getElementById('patientReqUrgency').value = 'Medium';
      document.getElementById('patientReqUnits').value = 1;
      await renderMyRequests();
      switchView('home');
    } catch(err){
      showToast('Could not submit your request. Please try again.', 'error');
    }
  });

  /* ---------------- Find a Donor ---------------- */
  async function renderDonors(){
    const bg = document.getElementById('patientFilterBloodGroup').value;
    const city = document.getElementById('patientFilterCity').value.trim().toLowerCase();
    const availability = document.getElementById('patientFilterAvailability').value;

    const allUsers = await DB.getUsers();
    const donors = allUsers.filter(u => u.role === 'donor')
      .filter(u => !bg || u.bloodGroup === bg)
      .filter(u => !city || (u.city || '').toLowerCase().includes(city))
      .filter(u => !availability || u.availability === availability);

    const wrap = document.getElementById('patientDonorResults');
    if(!donors.length){
      wrap.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">No donors match those filters yet. Try widening your search.</div>`;
      return;
    }
    wrap.innerHTML = donors.map(d => `
      <div class="donor-card">
        <div class="donor-card-top">
          <div class="avatar">${initials(d.fullName)}</div>
          <span class="bg-tag">${d.bloodGroup}</span>
        </div>
        <h4>${d.fullName}</h4>
        <span class="badge ${d.availability === 'available' ? 'available' : 'unavailable'}">${d.availability === 'available' ? 'Available' : 'Unavailable'}</span>
        <ul>
          <li>📍 ${d.city || '—'}</li>
          <li>📞 ${d.phone || '—'}</li>
        </ul>
        <button class="btn btn-primary btn-sm btn-block contact-donor-btn" data-phone="${d.phone}" data-name="${d.fullName}">Contact</button>
      </div>`).join('');
  }
  await renderDonors();
  document.getElementById('patientApplyFilters').addEventListener('click', renderDonors);

  document.getElementById('patientDonorResults').addEventListener('click', (e) => {
    if(e.target.classList.contains('contact-donor-btn')){
      const name = e.target.dataset.name, phone = e.target.dataset.phone;
      confirmDialog(`Reach out to ${name} at ${phone}? This will open your phone's dialer.`, () => {
        showToast(`Calling ${name}…`, 'info');
      }, { title:'Contact donor', confirmLabel:'Call now' });
    }
  });

  /* ---------------- Contact form ---------------- */
  document.getElementById('patientContactForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const subject = e.target.querySelector('input[type="text"]').value.trim();
    const message = e.target.querySelector('textarea').value.trim();

    try{
      await DB.addMessage({
        name: patientUser.fullName,
        email: patientUser.email,
        subject: subject,
        message: message,
        source: 'patient'
      });
      showToast('Message sent to the LifeLink support team.', 'success');
      e.target.reset();
    } catch(err){
      showToast('Failed to send message. Please try again.', 'error');
    }
  });

  /* ---------------- Accepted Requests ---------------- */
  async function renderAcceptedRequests(){
    const allAccepted = await DB.getAcceptedRequests();
    // Filter accepted requests for current patient
    const myAccepted = allAccepted.filter(acc => acc.patientEmail === patientUser.email);

    const body = document.getElementById('patientAcceptedRequestsBody');
    if(myAccepted.length){
      body.innerHTML = myAccepted.map(acc => `
        <tr>
          <td>${new Date(acc.acceptedAt).toLocaleDateString()}</td>
          <td>#${acc.requestId}</td>
          <td>${acc.donorName}</td>
          <td><span class="badge" style="background:var(--red-tint);color:var(--red-dark);font-weight:700;">${acc.donorBloodGroup}</span></td>
          <td>${acc.donorPhone || '—'}</td>
          <td><span class="badge" style="background:var(--red-tint);color:var(--red-dark);font-weight:700;">${acc.bloodGroup}</span></td>
          <td>${acc.hospital}</td>
          <td>${acc.city}</td>
          <td><span class="badge ${acc.urgency.toLowerCase()}">${acc.urgency}</span></td>
        </tr>
      `).join('');
    } else {
      body.innerHTML = `<tr><td colspan="9" class="empty-state">No donors have accepted your requests yet.</td></tr>`;
    }
  }
  await renderAcceptedRequests();

  /* ---------------- FAQ accordion (dashboard contact tab) ---------------- */
  document.querySelectorAll('#patientFaqList .faq-item').forEach(item => {
    const q = item.querySelector('.faq-q');
    const a = item.querySelector('.faq-a');
    q.addEventListener('click', () => {
      const isOpen = item.classList.contains('open');
      document.querySelectorAll('#patientFaqList .faq-item.open').forEach(other => {
        other.classList.remove('open'); other.querySelector('.faq-a').style.maxHeight = null;
      });
      if(!isOpen){ item.classList.add('open'); a.style.maxHeight = a.scrollHeight + 'px'; }
    });
  });

  /* ==========================================================================
     AI Assistant — rule-based patient chatbot
     ========================================================================== */
  const patientChatBody = document.getElementById('patientChatBody');
  const patientChatForm = document.getElementById('patientChatForm');
  const patientChatInput = document.getElementById('patientChatInput');
  const patientChatSuggestions = document.getElementById('patientChatSuggestions');

  function addMessage(text, who = 'bot'){
    const div = document.createElement('div');
    div.className = `msg ${who}`;
    div.textContent = text;
    patientChatBody.appendChild(div);
    patientChatBody.scrollTop = patientChatBody.scrollHeight;
  }
  function showTyping(){
    const div = document.createElement('div');
    div.className = 'msg bot typing';
    div.innerHTML = '<span></span><span></span><span></span>';
    patientChatBody.appendChild(div);
    patientChatBody.scrollTop = patientChatBody.scrollHeight;
    return div;
  }

  const compatibility = {
    'O-': 'O- is the universal red-cell donor and can donate to all blood types, but can only receive from O-.',
    'O+': 'O+ can donate to O+, A+, B+ and AB+, and can receive from O+ and O-.',
    'A-': 'A- can donate to A-, A+, AB- and AB+, and can receive from A- and O-.',
    'A+': 'A+ can donate to A+ and AB+, and can receive from A+, A-, O+ and O-.',
    'B-': 'B- can donate to B-, B+, AB- and AB+, and can receive from B- and O-.',
    'B+': 'B+ can donate to B+ and AB+, and can receive from B+, B-, O+ and O-.',
    'AB-': 'AB- can donate to AB- and AB+, and can receive from AB-, A-, B- and O-.',
    'AB+': 'AB+ is the universal recipient and can receive from all blood types, but can only donate to AB+.'
  };

  function patientBotReply(question){
    const q = question.toLowerCase();

    if(q.includes('find') && q.includes('donor')){
      return `Head over to the "Find a Donor" tab — you can filter by blood group, city, and availability, then contact a matching donor directly.`;
    }
    if(q.includes('plasma')){
      return `Plasma is the liquid part of blood carrying proteins, antibodies and nutrients. Plasma donation is used for burn victims, clotting disorders and immune therapies, and donors can typically give more frequently than with whole blood.`;
    }
    if(q.includes('safety') || q.includes('transfusion')){
      return `Transfusions in accredited hospitals are extensively screened for infections and cross-matched for blood type compatibility before use, making serious reactions rare.`;
    }
    if(q.includes('compat')){
      const asked = Object.keys(compatibility).find(bg => q.includes(bg.toLowerCase()));
      if(asked) return compatibility[asked];
      return `Compatibility depends on both blood type and Rh factor — for example, O- is the universal donor and AB+ is the universal recipient. Ask me about a specific type, like "O+ compatibility", for details.`;
    }
    if(q.includes('emergency') || q.includes('urgent') || q.includes('critical')){
      return `For urgent needs, submit a request from the "Blood Request" tab and set urgency to "Critical" — this surfaces it first to matching, available donors nearby. For life-threatening emergencies, please also contact your hospital's emergency department directly.`;
    }
    if(q.includes('hi') || q.includes('hello')){
      return `Hi ${patientUser.fullName.split(' ')[0]}! Ask me about finding donors, plasma donation, transfusion safety, or blood compatibility.`;
    }
    return `I can help with finding donors, plasma donation, transfusion safety, blood compatibility, or urgent request guidance. Could you rephrase your question around one of those topics?`;
  }

  function handlePatientQuestion(text){
    if(!text.trim()) return;
    addMessage(text, 'user');
    patientChatInput.value = '';
    const typingEl = showTyping();
    setTimeout(() => { typingEl.remove(); addMessage(patientBotReply(text), 'bot'); }, 650 + Math.random() * 400);
  }

  patientChatForm.addEventListener('submit', (e) => { e.preventDefault(); handlePatientQuestion(patientChatInput.value); });
  patientChatSuggestions.addEventListener('click', (e) => { if(e.target.tagName === 'BUTTON') handlePatientQuestion(e.target.dataset.q); });

  addMessage(`Hello ${patientUser.fullName.split(' ')[0]}! I'm your LifeLink Assistant. Ask me about finding donors, plasma, transfusion safety, or blood compatibility.`, 'bot');
})();
