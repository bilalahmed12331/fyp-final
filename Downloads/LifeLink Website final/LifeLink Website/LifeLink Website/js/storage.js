/* ==========================================================================
   storage.js — Supabase data layer + shared UI utilities
   (Toasts, confirm modal, id helper). Loaded on every page, after
   js/supabase.js. All DB.* functions are async (they hit Supabase),
   so callers must `await` them.
   ========================================================================== */

const DB_KEYS = {
  SESSION: 'lifelink_session',
  ADMIN_SESSION: 'lifelink_admin_session',
  MESSAGES: 'lifelink_messages',
  ACCEPTED_REQUESTS: 'lifelink_accepted_requests'
};

/* ---------------- Row <-> app-object mapping ---------------- */
function userRowToObj(row){
  if(!row) return null;
  return {
    id: row.id,
    fullName: row.full_name,
    username: row.username,
    email: row.email,
    password: row.password,
    phone: row.phone || '',
    address: row.address || '',
    bloodGroup: row.blood_group || '',
    dob: row.dob || '',
    gender: row.gender || '',
    role: row.role,
    city: row.city || '',
    availability: row.availability || '',
    lastDonation: row.last_donation || '',
    medical: row.medical || '',
    history: row.history || [],
    createdAt: row.created_at
  };
}

function userObjToRow(user){
  const row = {};
  if('fullName' in user) row.full_name = user.fullName;
  if('username' in user) row.username = user.username;
  if('email' in user) row.email = user.email;
  if('password' in user) row.password = user.password;
  if('phone' in user) row.phone = user.phone;
  if('address' in user) row.address = user.address;
  if('bloodGroup' in user) row.blood_group = user.bloodGroup;
  if('dob' in user) row.dob = user.dob || null;
  if('gender' in user) row.gender = user.gender;
  if('role' in user) row.role = user.role;
  if('city' in user) row.city = user.city;
  if('availability' in user) row.availability = user.availability || null;
  if('lastDonation' in user) row.last_donation = user.lastDonation || null;
  if('medical' in user) row.medical = user.medical;
  if('history' in user) row.history = user.history || [];
  return row;
}

function requestRowToObj(row){
  if(!row) return null;
  return {
    id: row.id,
    requestedBy: row.requested_by,
    patientName: row.patient_name,
    bloodGroup: row.blood_group,
    hospital: row.hospital,
    address: row.address || '',
    city: row.city,
    units: row.units,
    requiredDate: row.required_date || '',
    urgency: row.urgency,
    contact: row.contact,
    notes: row.notes || '',
    status: row.status,
    createdAt: row.created_at
  };
}

function requestObjToRow(req){
  return {
    id: req.id,
    requested_by: req.requestedBy,
    patient_name: req.patientName,
    blood_group: req.bloodGroup,
    hospital: req.hospital,
    address: req.address,
    city: req.city,
    units: req.units,
    required_date: req.requiredDate || null,
    urgency: req.urgency,
    contact: req.contact,
    notes: req.notes,
    status: req.status
  };
}

function msgRowToObj(row){
  if(!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    subject: row.subject,
    message: row.message,
    source: row.source,
    createdAt: row.created_at
  };
}

function messageObjToRow(msg){
  return {
    name: msg.name,
    email: msg.email,
    subject: msg.subject,
    message: msg.message,
    source: msg.source
  };
}

function dbError(context, error){
  console.error(`[LifeLink DB] ${context}:`, error);
  if(typeof showToast === 'function'){
    showToast('Something went wrong talking to the database. Please try again.', 'error');
  }
}

/* ---------------- Core CRUD over Supabase ---------------- */
const DB = {
  async getUsers(){
    const { data, error } = await supabase.from('users').select('*').order('created_at', { ascending: true });
    if(error){ dbError('getUsers', error); return []; }
    return (data || []).map(userRowToObj);
  },

  async addUser(user){
    const { data, error } = await supabase.from('users').insert(userObjToRow(user)).select().single();
    if(error){ dbError('addUser', error); throw error; }
    return userRowToObj(data);
  },

  async updateUser(email, patch){
    const { data, error } = await supabase
      .from('users')
      .update(userObjToRow(patch))
      .ilike('email', email)
      .select()
      .maybeSingle();
    if(error){ dbError('updateUser', error); return null; }
    return userRowToObj(data);
  },

  async findUserByEmail(email){
    if(!email) return null;
    const { data, error } = await supabase.from('users').select('*').ilike('email', email).maybeSingle();
    if(error){ dbError('findUserByEmail', error); return null; }
    return userRowToObj(data);
  },

  async getRequests(){
    const { data, error } = await supabase.from('requests').select('*').order('created_at', { ascending: false });
    if(error){ dbError('getRequests', error); return []; }
    return (data || []).map(requestRowToObj);
  },

  async addRequest(req){
    const { data, error } = await supabase.from('requests').insert(requestObjToRow(req)).select().single();
    if(error){ dbError('addRequest', error); throw error; }
    return requestRowToObj(data);
  },

  async deleteUser(email){
    const { error } = await supabase.from('users').ilike('email', email);
    if(error){ dbError('deleteUser', error); throw error; }
    return true;
  },

  async getMessages(){
    // Try localStorage first (no database connection)
    const localMessages = JSON.parse(localStorage.getItem(DB_KEYS.MESSAGES) || '[]');
    if(localMessages.length > 0){
      return localMessages;
    }
    // Fallback to database if localStorage is empty
    const { data, error } = await supabase.from('messages').select('*').order('created_at', { ascending: false });
    if(error){ dbError('getMessages', error); return []; }
    return (data || []).map(msgRowToObj);
  },

  async addMessage(msg){
    // Save to localStorage (no database connection)
    const localMessages = JSON.parse(localStorage.getItem(DB_KEYS.MESSAGES) || '[]');
    const newMessage = {
      id: uid('MSG'),
      name: msg.name,
      email: msg.email,
      subject: msg.subject,
      message: msg.message,
      source: msg.source,
      createdAt: new Date().toISOString()
    };
    localMessages.unshift(newMessage);
    localStorage.setItem(DB_KEYS.MESSAGES, JSON.stringify(localMessages));
    return newMessage;
  },

  async getAcceptedRequests(){
    // Get accepted requests from localStorage
    return JSON.parse(localStorage.getItem(DB_KEYS.ACCEPTED_REQUESTS) || '[]');
  },

  async addAcceptedRequest(acceptedRequest){
    // Save accepted request to localStorage
    const acceptedRequests = JSON.parse(localStorage.getItem(DB_KEYS.ACCEPTED_REQUESTS) || '[]');
    const newAccepted = {
      id: uid('ACC'),
      requestId: acceptedRequest.requestId,
      patientEmail: acceptedRequest.patientEmail,
      donorEmail: acceptedRequest.donorEmail,
      donorName: acceptedRequest.donorName,
      donorPhone: acceptedRequest.donorPhone,
      donorBloodGroup: acceptedRequest.donorBloodGroup,
      patientName: acceptedRequest.patientName,
      bloodGroup: acceptedRequest.bloodGroup,
      hospital: acceptedRequest.hospital,
      city: acceptedRequest.city,
      urgency: acceptedRequest.urgency,
      contact: acceptedRequest.contact,
      acceptedAt: new Date().toISOString()
    };
    acceptedRequests.unshift(newAccepted);
    localStorage.setItem(DB_KEYS.ACCEPTED_REQUESTS, JSON.stringify(acceptedRequests));
    return newAccepted;
  },

  /* ---- Session (kept in localStorage — just "who's logged in", no secrets) ---- */
  getSession(){ return JSON.parse(localStorage.getItem(DB_KEYS.SESSION) || 'null'); },
  setSession(session){ localStorage.setItem(DB_KEYS.SESSION, JSON.stringify(session)); },
  clearSession(){ localStorage.removeItem(DB_KEYS.SESSION); },

  getAdminSession(){ return JSON.parse(localStorage.getItem(DB_KEYS.ADMIN_SESSION) || 'null'); },
  setAdminSession(session){ localStorage.setItem(DB_KEYS.ADMIN_SESSION, JSON.stringify(session)); },
  clearAdminSession(){ localStorage.removeItem(DB_KEYS.ADMIN_SESSION); }
};

/* ---------------- Toast notifications ---------------- */
function showToast(message, type = 'info', duration = 3400){
  let wrap = document.getElementById('toast-container');
  if(!wrap){
    wrap = document.createElement('div');
    wrap.id = 'toast-container';
    document.body.appendChild(wrap);
  }
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  wrap.appendChild(el);
  setTimeout(() => { el.style.transition='opacity .3s ease'; el.style.opacity='0'; setTimeout(()=>el.remove(), 300); }, duration);
}

/* ---------------- Confirmation modal ---------------- */
function confirmDialog(message, onConfirm, opts = {}){
  let overlay = document.getElementById('confirm-overlay');
  if(overlay) overlay.remove();
  overlay = document.createElement('div');
  overlay.className = 'modal-overlay open';
  overlay.id = 'confirm-overlay';
  overlay.innerHTML = `
    <div class="modal-box">
      <h3>${opts.title || 'Please confirm'}</h3>
      <p>${message}</p>
      <div class="modal-actions">
        <button class="btn btn-ghost" id="confirmCancel">Cancel</button>
        <button class="btn btn-primary" id="confirmOk">${opts.confirmLabel || 'Confirm'}</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  overlay.querySelector('#confirmCancel').onclick = () => overlay.remove();
  overlay.addEventListener('click', (e) => { if(e.target === overlay) overlay.remove(); });
  overlay.querySelector('#confirmOk').onclick = () => { overlay.remove(); onConfirm(); };
}

/* ---------------- Simple id helper ---------------- */
function uid(prefix='ID'){ return `${prefix}-${Date.now().toString(36).toUpperCase()}${Math.floor(Math.random()*900+100)}`; }
