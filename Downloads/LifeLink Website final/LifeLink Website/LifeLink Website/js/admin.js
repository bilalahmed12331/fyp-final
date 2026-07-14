/* ==========================================================================
   admin.js — Admin dashboard logic: authentication, view switching,
   blood requests management, donor/patient information display.
   Depends on storage.js, validation.js
   ========================================================================== */

const ADMIN_CREDENTIALS = {
  email: 'lifelink123@gmail.com',
  password: 'lifelink123'
};

/* ---------------- Admin Login ---------------- */
const adminLoginForm = document.getElementById('adminLoginForm');
if(adminLoginForm){
  adminLoginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('adminEmail').value.trim();
    const password = document.getElementById('adminPassword').value;

    if(!email || !password){
      showToast('Please fill in all fields.', 'error');
      return;
    }

    if(email === ADMIN_CREDENTIALS.email && password === ADMIN_CREDENTIALS.password){
      DB.setAdminSession({ email: email, role: 'admin', loginTime: new Date().toISOString() });
      showToast('Admin login successful.', 'success');
      setTimeout(() => {
        window.location.href = 'admin-dashboard.html';
      }, 1000);
    } else {
      showToast('Invalid admin credentials.', 'error');
    }
  });
}

/* ---------------- Admin Dashboard ---------------- */
(async function initAdminDashboard(){
  const adminSession = DB.getAdminSession();

  if(adminSession && adminSession.role === 'admin'){

    /* ---------------- Sidebar / view navigation ---------------- */
    const sideNavButtons = document.querySelectorAll('.side-nav button[data-view]');
    const views = document.querySelectorAll('.dash-view');

    function switchView(name){
      views.forEach(v => v.classList.toggle('active', v.id === `view-${name}`));
      sideNavButtons.forEach(b => b.classList.toggle('active', b.dataset.view === name));
      document.getElementById('adminSidebar').classList.remove('open');
      document.getElementById('adminSidebarOverlay').classList.remove('open');
    }
    sideNavButtons.forEach(btn => btn.addEventListener('click', () => switchView(btn.dataset.view)));

    document.getElementById('adminLogoutBtn').addEventListener('click', () => {
      confirmDialog('You will be logged out of the admin panel. Continue?', () => {
        DB.clearAdminSession();
        showToast('Admin logged out successfully.', 'success');
        setTimeout(() => {
          window.location.href = 'index.html';
        }, 1000);
      }, { title:'Log out?', confirmLabel:'Log out' });
    });

    // Mobile sidebar toggle
    const sidebar = document.getElementById('adminSidebar');
    const overlay = document.getElementById('adminSidebarOverlay');
    document.getElementById('adminTopbarToggle').addEventListener('click', () => {
      sidebar.classList.add('open'); overlay.classList.add('open');
    });
    overlay.addEventListener('click', () => { sidebar.classList.remove('open'); overlay.classList.remove('open'); });

    /* ---------------- Blood Requests ---------------- */
    function urgencyBadgeClass(u){ return u.toLowerCase(); }

    async function renderRequests(){
      const requests = await DB.getRequests();
      const body = document.getElementById('adminRequestsBody');

      // Update stats
      document.getElementById('statTotalRequests').textContent = requests.length;
      document.getElementById('statOpenRequests').textContent = requests.filter(r => r.status === 'Open').length;
      document.getElementById('statCriticalRequests').textContent = requests.filter(r => r.urgency === 'Critical').length;
      document.getElementById('statCompletedRequests').textContent = requests.filter(r => r.status === 'Closed').length;

      if(!requests.length){
        body.innerHTML = `<tr><td colspan="8" class="empty-state">No blood requests yet.</td></tr>`;
        return;
      }

      body.innerHTML = requests.map(r => `
        <tr>
          <td>${r.id}</td>
          <td>${r.patientName}</td>
          <td><span class="badge" style="background:var(--red-tint);color:var(--red-dark);font-weight:700;">${r.bloodGroup}</span></td>
          <td>${r.hospital}</td>
          <td>${r.city}</td>
          <td><span class="badge ${urgencyBadgeClass(r.urgency)}">${r.urgency}</span></td>
          <td><span class="badge ${r.status === 'Open' ? 'open' : 'closed'}">${r.status}</span></td>
          <td>${new Date(r.createdAt).toLocaleDateString()}</td>
        </tr>
      `).join('');
    }

    /* ---------------- Donors ---------------- */
    async function renderDonors(){
      const allUsers = await DB.getUsers();
      const donors = allUsers.filter(u => u.role === 'donor');
      const body = document.getElementById('adminDonorsBody');

      // Update stats
      document.getElementById('statTotalDonors').textContent = donors.length;
      document.getElementById('statAvailableDonors').textContent = donors.filter(d => d.availability === 'available').length;
      document.getElementById('statUnavailableDonors').textContent = donors.filter(d => d.availability === 'unavailable').length;

      // Calculate new donors this week
      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
      document.getElementById('statRecentDonors').textContent = donors.filter(d => d.createdAt && new Date(d.createdAt) > oneWeekAgo).length;

      if(!donors.length){
        body.innerHTML = `<tr><td colspan="8" class="empty-state">No donors registered yet.</td></tr>`;
        return;
      }

      body.innerHTML = donors.map(d => `
        <tr>
          <td>${d.fullName}</td>
          <td>${d.email}</td>
          <td><span class="badge" style="background:var(--red-tint);color:var(--red-dark);font-weight:700;">${d.bloodGroup}</span></td>
          <td>${d.city || '—'}</td>
          <td>${d.phone || '—'}</td>
          <td><span class="badge ${d.availability === 'available' ? 'available' : 'unavailable'}">${d.availability === 'available' ? 'Available' : 'Unavailable'}</span></td>
          <td>${d.lastDonation ? new Date(d.lastDonation).toLocaleDateString() : '—'}</td>
          <td><button class="btn btn-ghost btn-sm" onclick="deleteUser('${d.email}', 'donor')">Delete</button></td>
        </tr>
      `).join('');
    }

    /* ---------------- Patients ---------------- */
    async function renderPatients(){
      const allUsers = await DB.getUsers();
      const patients = allUsers.filter(u => u.role === 'patient');
      const requests = await DB.getRequests();
      const body = document.getElementById('adminPatientsBody');

      // Update stats
      document.getElementById('statTotalPatients').textContent = patients.length;
      document.getElementById('statPatientRequests').textContent = requests.length;

      // Calculate active patients (those with open requests)
      const activePatientEmails = new Set(requests.filter(r => r.status === 'Open').map(r => r.requestedBy));
      document.getElementById('statActivePatients').textContent = activePatientEmails.size;

      // Calculate new patients this week
      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
      document.getElementById('statRecentPatients').textContent = patients.filter(p => p.createdAt && new Date(p.createdAt) > oneWeekAgo).length;

      if(!patients.length){
        body.innerHTML = `<tr><td colspan="7" class="empty-state">No patients registered yet.</td></tr>`;
        return;
      }

      body.innerHTML = patients.map(p => {
        const patientRequests = requests.filter(r => r.requestedBy === p.email);
        return `
          <tr>
            <td>${p.fullName}</td>
            <td>${p.email}</td>
            <td>${p.city || '—'}</td>
            <td>${p.phone || '—'}</td>
            <td>${patientRequests.length}</td>
            <td>${new Date(p.createdAt).toLocaleDateString()}</td>
            <td><button class="btn btn-ghost btn-sm" onclick="deleteUser('${p.email}', 'patient')">Delete</button></td>
          </tr>
        `;
      }).join('');
    }

    /* ---------------- Delete User ---------------- */
    async function deleteUser(email, role){
      confirmDialog(`Are you sure you want to delete this ${role}? This action cannot be undone.`, async () => {
        try{
          await DB.deleteUser(email);
          showToast(`${role.charAt(0).toUpperCase() + role.slice(1)} deleted successfully.`, 'success');
          if(role === 'donor'){
            await renderDonors();
          } else if(role === 'patient'){
            await renderPatients();
          }
        } catch(err){
          showToast('Failed to delete user. Please try again.', 'error');
        }
      }, { title: `Delete ${role}?`, confirmLabel: 'Delete' });
    }

    // Make deleteUser globally accessible for onclick handlers
    window.deleteUser = deleteUser;

    /* ---------------- Messages ---------------- */
    async function renderMessages(){
      const messages = await DB.getMessages();
      const body = document.getElementById('adminMessagesBody');

      // Update stats
      document.getElementById('statTotalMessages').textContent = messages.length;
      document.getElementById('statWebsiteMessages').textContent = messages.filter(m => m.source === 'website').length;
      document.getElementById('statPatientMessages').textContent = messages.filter(m => m.source === 'patient').length;
      document.getElementById('statDonorMessages').textContent = messages.filter(m => m.source === 'donor').length;

      if(!messages.length){
        body.innerHTML = `<tr><td colspan="6" class="empty-state">No messages received yet.</td></tr>`;
        return;
      }

      body.innerHTML = messages.map(m => `
        <tr>
          <td>${new Date(m.createdAt).toLocaleDateString()}</td>
          <td>${m.name}</td>
          <td>${m.email}</td>
          <td>${m.subject || '—'}</td>
          <td><span class="badge" style="background:var(--cream);color:var(--ink);">${m.source}</span></td>
          <td style="max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${m.message}</td>
        </tr>
      `).join('');
    }

    /* ---------------- Initial Render ---------------- */
    await renderRequests();
    await renderDonors();
    await renderPatients();
    await renderMessages();

  } else if(window.location.pathname.includes('admin-dashboard.html')){
    // Redirect to admin login if not authenticated
    showToast('Please log in to access the admin panel.', 'error');
    setTimeout(() => {
      window.location.href = 'admin-login.html';
    }, 1500);
  }
})();
