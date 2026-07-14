/* ==========================================================================
   donor.js — Donor dashboard logic: view switching, profile summary,
   donate form, donation history, AI Assistant chatbot.
   Depends on storage.js, validation.js, auth.js
   ========================================================================== */

(async function initDonorDashboard(){
  const donorUser = await requireRole('donor');
  if(!donorUser) return;

  /* ---------------- Sidebar / view navigation ---------------- */
  const sideNavButtons = document.querySelectorAll('.side-nav button[data-view]');
  const views = document.querySelectorAll('.dash-view');

  function switchView(name){
    views.forEach(v => v.classList.toggle('active', v.id === `view-${name}`));
    sideNavButtons.forEach(b => b.classList.toggle('active', b.dataset.view === name));
    document.getElementById('donorSidebar').classList.remove('open');
    document.getElementById('donorSidebarOverlay').classList.remove('open');
    // Reload blood requests when switching to requests view
    if(name === 'requests'){
      loadBloodRequests();
    }
  }
  sideNavButtons.forEach(btn => btn.addEventListener('click', () => switchView(btn.dataset.view)));
  document.querySelectorAll('[data-goto]').forEach(el => el.addEventListener('click', () => switchView(el.dataset.goto)));

  document.getElementById('donorLogoutBtn').addEventListener('click', () => {
    confirmDialog('You will need to log in again to access your dashboard. Continue?', logoutUser, { title:'Log out?', confirmLabel:'Log out' });
  });

  // Mobile sidebar toggle
  const sidebar = document.getElementById('donorSidebar');
  const overlay = document.getElementById('donorSidebarOverlay');
  document.getElementById('donorTopbarToggle').addEventListener('click', () => {
    sidebar.classList.add('open'); overlay.classList.add('open');
  });
  overlay.addEventListener('click', () => { sidebar.classList.remove('open'); overlay.classList.remove('open'); });

  /* ---------------- Populate sidebar & home ---------------- */
  function initials(name){ return name.split(' ').map(n => n[0]).join('').slice(0,2).toUpperCase(); }

  async function renderProfile(){
    const u = await getCurrentUser();
    document.getElementById('donorSideAvatar').textContent = initials(u.fullName);
    document.getElementById('donorSideName').textContent = u.fullName;
    document.getElementById('donorSideRole').textContent = u.role;
    document.getElementById('donorHomeName').textContent = u.fullName.split(' ')[0];

    document.getElementById('statBloodGroup').textContent = u.bloodGroup;
    document.getElementById('statAvailability').textContent = u.availability === 'available' ? 'Available' : 'Unavailable';
    document.getElementById('statLastDonation').textContent = u.lastDonation ? new Date(u.lastDonation).toLocaleDateString() : '—';

    let daysLeft = 0;
    if(u.lastDonation){
      const next = new Date(u.lastDonation); next.setDate(next.getDate() + 90);
      daysLeft = Math.max(0, Math.ceil((next - new Date()) / 86400000));
    }
    document.getElementById('statEligible').textContent = daysLeft === 0 ? 'Now' : daysLeft;

    // Recent activity table
    const body = document.getElementById('recentActivityBody');
    const history = u.history && u.history.length ? u.history : [];
    if(history.length){
      body.innerHTML = history.map(h => `<tr><td>${new Date(h.date).toLocaleDateString()}</td><td>Blood donation</td><td>${h.location}</td><td><span class="badge available">Completed</span></td></tr>`).join('');
    } else {
      body.innerHTML = `<tr><td colspan="4" class="empty-state">No recent activity yet — your next donation will show up here.</td></tr>`;
    }

    // Donate form prefill
    document.getElementById('donorDonateBloodGroup').value = u.bloodGroup;
    document.getElementById('donorDonateLocation').value = u.city || '';
    document.getElementById('donorDonatePhone').value = u.phone || '';
    document.getElementById('donorDonateLastDate').value = u.lastDonation || '';
    document.getElementById('donorDonateAvailability').value = u.availability || 'available';
    document.getElementById('donorDonateMedical').value = u.medical || '';
    document.getElementById('donorAvailabilityBadge').textContent = u.availability === 'available' ? 'Available' : 'Unavailable';
    document.getElementById('donorAvailabilityBadge').className = 'badge ' + (u.availability === 'available' ? 'available' : 'unavailable');

    const histBody = document.getElementById('donorDonationHistoryBody');
    histBody.innerHTML = history.length
      ? history.map(h => `<tr><td>${new Date(h.date).toLocaleDateString()}</td><td>${h.location}</td></tr>`).join('')
      : `<tr><td colspan="2" class="empty-state">No donation history recorded yet.</td></tr>`;
  }
  await renderProfile();

  /* ---------------- Donate form ---------------- */
  document.getElementById('donorDonateForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const u = await getCurrentUser();
    const lastDate = document.getElementById('donorDonateLastDate').value;
    const patch = {
      bloodGroup: document.getElementById('donorDonateBloodGroup').value,
      city: document.getElementById('donorDonateLocation').value,
      phone: document.getElementById('donorDonatePhone').value,
      lastDonation: lastDate,
      availability: document.getElementById('donorDonateAvailability').value,
      medical: document.getElementById('donorDonateMedical').value
    };
    if(lastDate && lastDate !== u.lastDonation){
      patch.history = [ { date: lastDate, location: patch.city || 'Not specified' }, ...(u.history || []) ];
    }
    await DB.updateUser(u.email, patch);
    showToast('Donation information saved.', 'success');
    await renderProfile();
  });

  document.getElementById('donorUpdateStatusBtn').addEventListener('click', async () => {
    const u = await getCurrentUser();
    const newStatus = u.availability === 'available' ? 'unavailable' : 'available';
    await DB.updateUser(u.email, { availability: newStatus });
    document.getElementById('donorDonateAvailability').value = newStatus;
    showToast(`Status updated to ${newStatus}.`, 'success');
    await renderProfile();
  });

  /* ---------------- Contact form ---------------- */
  document.getElementById('donorContactForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const u = await getCurrentUser();
    const subject = e.target.querySelector('input[type="text"]').value.trim();
    const message = e.target.querySelector('textarea').value.trim();

    try{
      await DB.addMessage({
        name: u.fullName,
        email: u.email,
        subject: subject,
        message: message,
        source: 'donor'
      });
      showToast('Message sent to the LifeLink support team.', 'success');
      e.target.reset();
    } catch(err){
      showToast('Failed to send message. Please try again.', 'error');
    }
  });

  /* ---------------- Blood Requests ---------------- */
  async function loadBloodRequests(bloodGroupFilter = '', cityFilter = ''){
    console.log('Loading blood requests...');
    const allRequests = await DB.getRequests();
    const acceptedRequests = await DB.getAcceptedRequests();
    const u = await getCurrentUser();
    console.log('All requests:', allRequests);

    // Apply filters
    let filtered = allRequests;
    if(bloodGroupFilter){
      filtered = filtered.filter(r => r.bloodGroup === bloodGroupFilter);
    }
    if(cityFilter){
      filtered = filtered.filter(r => r.city.toLowerCase().includes(cityFilter.toLowerCase()));
    }

    console.log('Filtered requests:', filtered.length);

    const tbody = document.getElementById('donorRequestsBody');
    if(filtered.length){
      tbody.innerHTML = filtered.map(r => {
        // Check if this request is already accepted by current donor
        const isAccepted = acceptedRequests.some(acc => acc.requestId === r.id && acc.donorEmail === u.email);
        const actionButton = isAccepted 
          ? `<span class="badge available">Accepted</span>`
          : `<button class="btn btn-primary btn-sm" onclick="acceptRequest('${r.id}', '${r.requestedBy}', '${r.patientName}', '${r.bloodGroup}', '${r.hospital}', '${r.city}', '${r.urgency}', '${r.contact}')">Accept</button>`;
        
        return `
        <tr>
          <td>#${r.id}</td>
          <td>${r.patientName}</td>
          <td><span class="badge" style="background:var(--red-tint);color:var(--red-dark);font-weight:700;">${r.bloodGroup}</span></td>
          <td>${r.hospital}</td>
          <td>${r.city}</td>
          <td>${r.contact}</td>
          <td><span class="badge ${r.urgency.toLowerCase()}">${r.urgency}</span></td>
          <td><span class="badge ${r.status === 'Open' ? 'open' : 'closed'}">${r.status}</span></td>
          <td>${new Date(r.requiredDate).toLocaleDateString()}</td>
          <td>${actionButton}</td>
        </tr>
      `;
      }).join('');
    } else {
      tbody.innerHTML = `<tr><td colspan="10" class="empty-state">No blood requests found matching your criteria.</td></tr>`;
    }
  }

  /* ---------------- Accept Request ---------------- */
  async function acceptRequest(requestId, patientEmail, patientName, bloodGroup, hospital, city, urgency, contact){
    const u = await getCurrentUser();
    
    confirmDialog(`Are you sure you want to accept this blood request from ${patientName}? This will notify the patient that you are available to donate.`, async () => {
      try{
        await DB.addAcceptedRequest({
          requestId: requestId,
          patientEmail: patientEmail,
          donorEmail: u.email,
          donorName: u.fullName,
          donorPhone: u.phone,
          donorBloodGroup: u.bloodGroup,
          patientName: patientName,
          bloodGroup: bloodGroup,
          hospital: hospital,
          city: city,
          urgency: urgency,
          contact: contact
        });
        showToast('Request accepted! The patient has been notified.', 'success');
        await loadBloodRequests();
      } catch(err){
        showToast('Failed to accept request. Please try again.', 'error');
      }
    }, { title: 'Accept Blood Request', confirmLabel: 'Accept' });
  }

  // Make acceptRequest globally accessible for onclick handlers
  window.acceptRequest = acceptRequest;

  // Load initial requests
  await loadBloodRequests();

  // Filter button handler
  document.getElementById('donorApplyRequestFilters').addEventListener('click', () => {
    const bloodGroup = document.getElementById('donorRequestBloodGroup').value;
    const city = document.getElementById('donorRequestCity').value;
    loadBloodRequests(bloodGroup, city);
  });

  /* ==========================================================================
     AI Assistant — rule-based donor chatbot
     ========================================================================== */
  const donorChatBody = document.getElementById('donorChatBody');
  const donorChatForm = document.getElementById('donorChatForm');
  const donorChatInput = document.getElementById('donorChatInput');
  const donorChatSuggestions = document.getElementById('donorChatSuggestions');

  function addMessage(text, who = 'bot'){
    const div = document.createElement('div');
    div.className = `msg ${who}`;
    div.textContent = text;
    donorChatBody.appendChild(div);
    donorChatBody.scrollTop = donorChatBody.scrollHeight;
  }

  function showTyping(){
    const div = document.createElement('div');
    div.className = 'msg bot typing';
    div.innerHTML = '<span></span><span></span><span></span>';
    donorChatBody.appendChild(div);
    donorChatBody.scrollTop = donorChatBody.scrollHeight;
    return div;
  }

  async function donorBotReply(question){
    const u = await getCurrentUser();
    const q = question.toLowerCase();

    if(q.includes('today') || q.includes('can i donate')){
      let daysLeft = 0;
      if(u.lastDonation){
        const next = new Date(u.lastDonation); next.setDate(next.getDate() + 90);
        daysLeft = Math.max(0, Math.ceil((next - new Date()) / 86400000));
      }
      if(daysLeft > 0) return `Based on your last donation on ${new Date(u.lastDonation).toLocaleDateString()}, you should wait about ${daysLeft} more day(s) before donating again — your body needs roughly 90 days to fully replenish.`;
      return `You look eligible based on timing! Just make sure you've had a good night's sleep, a meal within the last few hours, and no recent illness before you head in.`;
    }
    if(q.includes('food') || q.includes('eat')){
      return `Have an iron-rich meal (leafy greens, red meat, or lentils) and stay well hydrated in the hours before donating. Avoid fatty foods right before — they can affect the screening tests.`;
    }
    if(q.includes('eligible') || q.includes('eligibility')){
      return `Generally you're eligible if you're 18–65, weigh over 50kg, feel well, and haven't donated in the last 90 days. Certain medications, recent tattoos, or travel history can temporarily affect eligibility — let me know if any of those apply and I can guide you further.`;
    }
    if(q.includes('how often')){
      return `Whole blood donation is typically safe every 90 days (about 3 months) for most donors, giving your iron levels time to recover.`;
    }
    if(q.includes('benefit')){
      return `Donating blood can help lower iron overload, gives you a free mini health check (pulse, blood pressure, haemoglobin), and of course — it can save up to three lives per donation.`;
    }
    if(q.includes('plasma')){
      return `Plasma is the liquid part of blood that carries cells, proteins and nutrients. Plasma-only donation is possible more frequently than whole blood, typically every 28 days, depending on local guidelines.`;
    }
    if(q.includes('hi') || q.includes('hello')){
      return `Hi ${u.fullName.split(' ')[0]}! Ask me anything about eligibility, timing, nutrition, or the benefits of donating.`;
    }
    return `That's a great question. For anything requiring a medical judgement call, I'd recommend checking with the screening nurse at your donation centre — but I'm happy to help with general eligibility, timing, or nutrition questions.`;
  }

  function handleDonorQuestion(text){
    if(!text.trim()) return;
    addMessage(text, 'user');
    donorChatInput.value = '';
    const typingEl = showTyping();
    setTimeout(async () => {
      const reply = await donorBotReply(text);
      typingEl.remove();
      addMessage(reply, 'bot');
    }, 650 + Math.random() * 400);
  }

  donorChatForm.addEventListener('submit', (e) => { e.preventDefault(); handleDonorQuestion(donorChatInput.value); });
  donorChatSuggestions.addEventListener('click', (e) => {
    if(e.target.tagName === 'BUTTON') handleDonorQuestion(e.target.dataset.q);
  });

  // Greeting
  addMessage(`Hello ${donorUser.fullName.split(' ')[0]}! I'm your LifeLink Assistant. Ask me about eligibility, timing, nutrition, or donation benefits.`, 'bot');
})();
