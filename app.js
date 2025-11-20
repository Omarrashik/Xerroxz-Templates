/*
  SECTION: storage keys and helpers
*/
const STORAGE_KEYS = {
  auth: 'pstm_auth', // {salt: base64, hash: base64}
  data: 'pstm_data', // {sections: [{id,title,boxes:[{id,title,text}]}]}
  style: 'pstm_style' // {bgDataURL, blur, opacity, fontSize, fontColor}
};

// Utility: random salt
function genSalt(len=16){
  const arr = new Uint8Array(len); crypto.getRandomValues(arr); return arrayBufferToBase64(arr);
}
function arrayBufferToBase64(buffer){
  let binary=''; const bytes = new Uint8Array(buffer);
  for(let i=0;i<bytes.byteLength;i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}
function base64ToArrayBuffer(b64){
  const binary = atob(b64); const len=binary.length; const bytes = new Uint8Array(len);
  for(let i=0;i<len;i++) bytes[i]=binary.charCodeAt(i); return bytes.buffer;
}

async function sha256(str){
  const enc = new TextEncoder().encode(str);
  const hashBuf = await crypto.subtle.digest('SHA-256', enc);
  return arrayBufferToBase64(hashBuf);
}

// Combine password + salt -> hash string
async function hashPassword(password, salt){
  return await sha256(password + salt);
}

/*
  SECTION: app state
*/
let state = {
  loggedIn: false,
  editMode: false,
  data: {sections:[]},
  selectedSection: null,
  style: {bgDataURL:null, blur:6, opacity:0.25, fontSize:14, fontColor:'#111111'},
};

/*
  SECTION: load/save helpers
*/
function saveDataToStorage(){
  localStorage.setItem(STORAGE_KEYS.data, JSON.stringify(state.data));
}
function loadDataFromStorage(){
  const raw = localStorage.getItem(STORAGE_KEYS.data);
  if(raw){
    try{state.data = JSON.parse(raw);}catch(e){console.warn(e)}
  } else {
    // initial demo structure
    state.data = {sections:[{id:genId(), title:'Examples', boxes:[{id:genId(), title:'Sample Template', text:'This is a sample template.\nYou can edit it.'}]}]};
    saveDataToStorage();
  }
}
function saveStyleToStorage(){ localStorage.setItem(STORAGE_KEYS.style, JSON.stringify(state.style)); applyStyleToDOM(); }
function loadStyleFromStorage(){ const raw = localStorage.getItem(STORAGE_KEYS.style); if(raw) state.style = JSON.parse(raw); applyStyleToDOM(); }

function genId(){ return 'id_' + Math.random().toString(36).slice(2,9);
}

/*
  SECTION: auth
*/
async function setPassword(password){
  const salt = genSalt(); const hash = await hashPassword(password, salt);
  localStorage.setItem(STORAGE_KEYS.auth, JSON.stringify({salt, hash}));
}
async function verifyPassword(password){
  const raw = localStorage.getItem(STORAGE_KEYS.auth); if(!raw) return false;
  const {salt, hash} = JSON.parse(raw);
  const h2 = await hashPassword(password, salt); return h2 === hash;
}
async function changePassword(oldPass, newPass){
  const ok = await verifyPassword(oldPass); if(!ok) throw new Error('old password incorrect');
  await setPassword(newPass);
}

/*
  SECTION: UI bindings and rendering
*/
const $ = id => document.getElementById(id);

function init(){
  // initial load
  loadDataFromStorage(); loadStyleFromStorage();

  // UI refs
  const loginScreen = $('login-screen');
  const loginTitle = $('login-title');
  const pwdInput = $('password-input');
  const pwdConfirm = $('password-confirm');
  const loginBtn = $('login-btn');
  const loginMsg = $('login-msg');
  const mainUI = $('main-ui');
  const logoutBtn = $('logout-btn');

  // determine if password exists
  const hasAuth = !!localStorage.getItem(STORAGE_KEYS.auth);
  if(hasAuth){ loginTitle.textContent='Enter password'; pwdConfirm.style.display='none'; loginBtn.textContent='Login'; }
  else { loginTitle.textContent='Set a password'; pwdConfirm.style.display='block'; loginBtn.textContent='Save'; }

  // events
  loginBtn.addEventListener('click', async ()=>{
    const pw = pwdInput.value || '';
    if(!pw){ loginMsg.textContent='Password required'; return; }
    if(!hasAuth){ // setup
      const pwc = pwdConfirm.value || '';
      if(pw !== pwc){ loginMsg.textContent='Passwords do not match'; return; }
      await setPassword(pw);
      loginMsg.textContent='Password set — logged in';
      sessionStorage.setItem('pstm_logged_in', '1');
      onLogin();
    } else {
      const ok = await verifyPassword(pw);
      if(!ok){ loginMsg.textContent='Incorrect password'; return; }
      loginMsg.textContent=''; sessionStorage.setItem('pstm_logged_in','1'); onLogin();
    }
  });

  // logout
  $('logout-top-btn').addEventListener('click', ()=>{ doLogout(); });

  // profile toggle
  $('profile-icon').addEventListener('click', ()=>{ $('profile-menu').classList.toggle('hidden'); });
  $('toggle-edit-btn').addEventListener('click', ()=>{ toggleEditMode(); });
  $('change-password-btn').addEventListener('click', ()=>{ promptChangePassword(); });
  $('style-btn').addEventListener('click', ()=>{ $('style-modal').classList.remove('hidden'); });

  // style modal
  $('close-style-btn').addEventListener('click', ()=>{ $('style-modal').classList.add('hidden'); });
  $('save-style-btn').addEventListener('click', ()=>{ saveStyleFromControls(); $('style-modal').classList.add('hidden'); });
  $('bg-file').addEventListener('change', handleBgFile);

  // main actions
  $('add-section-btn').addEventListener('click', ()=>{ if(!state.editMode) return alert('Enable Edit Mode to add sections'); createSectionPrompt(); });
  $('create-box-btn').addEventListener('click', ()=>{ if(!state.selectedSection) return; if(!state.editMode) return alert('Enable Edit Mode to create boxes'); createBoxPrompt(state.selectedSection); });
  $('save-section-btn').addEventListener('click', ()=>{ saveCurrentSectionToStorage(); });
  $('save-all-btn').addEventListener('click', ()=>{ saveDataToStorage(); alert('All data saved'); });

  // initial loggedIn check
  if(sessionStorage.getItem('pstm_logged_in')) onLogin();
  render();
}

function onLogin(){
  $('login-screen').classList.add('hidden'); $('main-ui').classList.remove('hidden'); state.loggedIn=true; render();
}
function doLogout(){ sessionStorage.removeItem('pstm_logged_in'); state.loggedIn=false; $('main-ui').classList.add('hidden'); $('login-screen').classList.remove('hidden'); }

function toggleEditMode(){ state.editMode = !state.editMode; render(); }

function promptChangePassword(){
  const oldp = prompt('Enter current password'); if(oldp===null) return;
  const newp = prompt('Enter new password'); if(newp===null) return;
  changePassword(oldp,newp).then(()=>alert('Password changed')).catch(e=>alert('Failed: '+e.message));
}

/*
  SECTION: rendering sections & boxes
*/
function render(){
  renderSectionsList(); renderSectionArea(); renderStylePanel();
}

function renderSectionsList(){
  const list = $('sections-list'); list.innerHTML = '';
  state.data.sections.forEach((sec, idx)=>{
    const el = document.createElement('div'); el.className='section-item'; el.draggable = state.editMode;
    el.dataset.idx = idx;
    el.innerHTML = `<div class="num">${idx+1}</div><div class="title">${escapeHtml(sec.title)}</div>`;
    el.addEventListener('click', ()=>{ state.selectedSection = sec.id; renderSectionArea(); });

    if(state.editMode){
      // rename on double-click
      el.addEventListener('dblclick', ()=>{ const t = prompt('Rename section', sec.title); if(t!==null) { sec.title = t; renderSectionsList(); } });
      // drag handlers for reorder
      el.addEventListener('dragstart', (e)=>{ e.dataTransfer.setData('text/section-idx', idx); });
      el.addEventListener('dragover', (e)=>{ e.preventDefault(); });
      el.addEventListener('drop', (e)=>{
        e.preventDefault(); const from = parseInt(e.dataTransfer.getData('text/section-idx')); const to = idx; if(!isNaN(from)) reorderSections(from,to);
      });
    }
    list.appendChild(el);
  });
}

function reorderSections(from,to){
  const arr = state.data.sections; const [m] = arr.splice(from,1); arr.splice(to,0,m); renderSectionsList();
}

function renderSectionArea(){
  const selId = state.selectedSection || (state.data.sections[0] && state.data.sections[0].id);
  if(!selId){ $('section-title').textContent='No sections'; $('boxes-container').innerHTML=''; return; }
  state.selectedSection = selId;
  const sec = state.data.sections.find(s=>s.id===selId);
  if(!sec) return;
  $('section-title').textContent = sec.title;
  const c = $('boxes-container'); c.innerHTML = '';

  sec.boxes.forEach((box, idx)=>{
    const div = document.createElement('div'); div.className='box'; div.draggable = state.editMode;
    div.dataset.boxId = box.id; div.innerHTML = `
      <div class="box-header">
        <h3 class="box-title">${escapeHtml(box.title)}</h3>
        <div class="box-head-actions">
          <button class="copy-btn secondary">Copy</button>
        </div>
      </div>
      <textarea class="box-text" rows="1" readonly>${escapeHtml(box.text)}</textarea>
      <div class="actions"></div>
    `;

    const ta = div.querySelector('.box-text'); const copyBtn = div.querySelector('.copy-btn');
    autoSizeTextarea(ta);
    ta.addEventListener('input', ()=>autoSizeTextarea(ta));

    copyBtn.addEventListener('click', ()=>{ navigator.clipboard.writeText(ta.value).then(()=>alert('Copied')); });

    // Edit mode controls
    const actions = div.querySelector('.actions');
    if(state.editMode){
      const editBtn = document.createElement('button'); editBtn.textContent='Edit'; editBtn.className='secondary';
      const saveBtn = document.createElement('button'); saveBtn.textContent='Save';
      const delBtn = document.createElement('button'); delBtn.textContent='Delete'; delBtn.className='secondary';

      editBtn.addEventListener('click', ()=>{ ta.readOnly=false; ta.focus(); });
      saveBtn.addEventListener('click', ()=>{ ta.readOnly=true; box.text = ta.value; saveDataToStorage(); alert('Box saved'); renderSectionArea(); });
      delBtn.addEventListener('click', ()=>{ if(confirm('Delete this box?')){ sec.boxes.splice(idx,1); renderSectionArea(); } });

      actions.appendChild(editBtn); actions.appendChild(saveBtn); actions.appendChild(delBtn);

      // allow renaming title inline
      div.querySelector('.box-title').addEventListener('dblclick', ()=>{
        const t = prompt('Box title', box.title); if(t!==null){ box.title = t; renderSectionArea(); }
      });

      // drag & drop for boxes
      div.addEventListener('dragstart', (e)=>{ e.dataTransfer.setData('text/box-idx', idx); });
      div.addEventListener('dragover', (e)=>{ e.preventDefault(); });
      div.addEventListener('drop', (e)=>{ e.preventDefault(); const from = parseInt(e.dataTransfer.getData('text/box-idx')); const to = idx; if(!isNaN(from)) reorderBoxes(sec, from, to); });

    }

    c.appendChild(div);
  });
}

function reorderBoxes(sec, from, to){ const [m] = sec.boxes.splice(from,1); sec.boxes.splice(to,0,m); renderSectionArea(); }

function createSectionPrompt(){ const title = prompt('Section title','New Section'); if(!title) return; state.data.sections.push({id:genId(), title, boxes:[]}); renderSectionsList(); }
function createBoxPrompt(sectionId){ const sec = state.data.sections.find(s=>s.id===sectionId); if(!sec) return; const header = prompt('Box title','New Box'); const box = {id:genId(), title: header||'New Box', text:''}; sec.boxes.push(box); renderSectionArea(); }

function saveCurrentSectionToStorage(){ saveDataToStorage(); alert('Section saved'); }

/*
  SECTION: style controls
*/
function handleBgFile(e){ const f = e.target.files[0]; if(!f) return; if(f.size > 2_000_000) { if(!confirm('File is large (>2MB). Continue?')) return; }
  const reader = new FileReader(); reader.onload = ()=>{ state.style.bgDataURL = reader.result; applyStyleToDOM(); }; reader.readAsDataURL(f);
}

function renderStylePanel(){ // populate controls
  $('bg-blur').value = state.style.blur; $('bg-opacity').value = state.style.opacity; $('font-size').value = state.style.fontSize; $('font-color').value = state.style.fontColor;
}
function saveStyleFromControls(){ state.style.blur = parseInt($('bg-blur').value); state.style.opacity = parseFloat($('bg-opacity').value); state.style.fontSize = parseInt($('font-size').value); state.style.fontColor = $('font-color').value; saveStyleToStorage(); }
function applyStyleToDOM(){
  if(state.style.bgDataURL) document.documentElement.style.setProperty('--bg-image', `url(${state.style.bgDataURL})`);
  document.documentElement.style.setProperty('--bg-filter', `blur(${state.style.blur}px)`);
  document.documentElement.style.setProperty('--bg-opacity', state.style.opacity);
  document.documentElement.style.setProperty('--font-size', state.style.fontSize + 'px');
  document.documentElement.style.setProperty('--text', state.style.fontColor);
}

/*
  SECTION: helpers
*/
function autoSizeTextarea(ta){ ta.style.height='auto'; ta.style.height = (ta.scrollHeight) + 'px'; }
function escapeHtml(s){ if(!s) return ''; return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'); }

// init on DOM ready
window.addEventListener('DOMContentLoaded', init);
