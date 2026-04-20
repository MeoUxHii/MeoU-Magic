const auth = window.auth;
const db = window.db;
const appId = window.appId;

const authGuard = document.getElementById('auth-guard');
const optionsContent = document.getElementById('options-content');
const tableBody = document.getElementById('table-body');
const addForm = document.getElementById('add-form');
const shortcutInput = document.getElementById('shortcut-input');
const shortcutError = document.getElementById('shortcut-error');

const editModal = document.getElementById('edit-modal');
const editShortcutInput = document.getElementById('edit-shortcut');
const editTextInput = document.getElementById('edit-text');
const editShortcutError = document.getElementById('edit-shortcut-error');

const deleteModal = document.getElementById('delete-confirm-modal');
let deleteIdTarget = null; 

let currentUser = null;
let shortcuts = [];
let unsubscribeDb = null;
let editingDocId = null;

if (localStorage.getItem('meou_user_email')) optionsContent.classList.remove('hidden');

auth.onAuthStateChanged((user) => {
    if (user && user.emailVerified) {
        currentUser = user;
        authGuard.classList.add('hidden');
        optionsContent.classList.remove('hidden');
        startDatabaseSync(user.uid);
    } else {
        currentUser = null;
        optionsContent.classList.add('hidden');
        authGuard.classList.remove('hidden');
        if (unsubscribeDb) unsubscribeDb();
    }
});

function startDatabaseSync(userId) {
    unsubscribeDb = db.collection('artifacts').doc(appId).collection('users').doc(userId).collection('shortcuts')
        .onSnapshot((snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            data.sort((a, b) => a.shortcut.localeCompare(b.shortcut));
            shortcuts = data;
            chrome.storage.local.set({ shortcuts: data });
            renderTable();
        });
}

shortcutInput.addEventListener('input', () => {
    const val = shortcutInput.value.trim();
    const isDuplicate = shortcuts.some(s => s.shortcut === val);
    if (isDuplicate && val !== "") {
        shortcutError.classList.remove('hidden');
    } else {
        shortcutError.classList.add('hidden');
    }
});

editShortcutInput.addEventListener('input', () => {
    const val = editShortcutInput.value.trim();
    const isDuplicate = shortcuts.some(s => s.shortcut === val && s.id !== editingDocId);
    if (isDuplicate && val !== "") {
        editShortcutError.classList.remove('hidden');
    } else {
        editShortcutError.classList.add('hidden');
    }
});

function renderTable() {
    tableBody.innerHTML = shortcuts.length === 0 ? '<tr><td colspan="3" style="text-align:center; color:#999; padding:30px;">Chưa có phím tắt.</td></tr>' : '';
    shortcuts.forEach((item) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><span class="tag">${item.shortcut}</span></td>
            <td><div style="max-height: 40px; overflow:hidden; text-overflow: ellipsis; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical;">${item.text}</div></td>
            <td style="text-align: right; white-space: nowrap;">
                <button class="icon-btn edit-btn" data-id="${item.id}">
                    <svg width="20px" height="20px" viewBox="0 0 24 24" fill="none"><path opacity="0.5" d="M4 22H20" stroke="#1C274C" stroke-width="1.5" stroke-linecap="round"/><path d="M14.6296 2.92142L13.8881 3.66293L7.07106 10.4799C6.60933 10.9416 6.37846 11.1725 6.17992 11.4271C5.94571 11.7273 5.74491 12.0522 5.58107 12.396C5.44219 12.6874 5.33894 12.9972 5.13245 13.6167L4.25745 16.2417L4.04356 16.8833C3.94194 17.1882 4.02128 17.5243 4.2485 17.7515C4.47573 17.9787 4.81182 18.0581 5.11667 17.9564L5.75834 17.7426L8.38334 16.8675L8.3834 16.8675C9.00284 16.6611 9.31256 16.5578 9.60398 16.4189C9.94775 16.2551 10.2727 16.0543 10.5729 15.8201C10.8275 15.6215 11.0583 15.3907 11.5201 14.929L11.5201 14.9289L18.3371 8.11195L19.0786 7.37044C20.3071 6.14188 20.3071 4.14999 19.0786 2.92142C17.85 1.69286 15.8581 1.69286 14.6296 2.92142Z" stroke="#1C274C" stroke-width="1.5"/><path opacity="0.5" d="M13.8879 3.66406C13.8879 3.66406 13.9806 5.23976 15.3709 6.63008C16.7613 8.0204 18.337 8.11308 18.337 8.11308M5.75821 17.7437L4.25732 16.2428" stroke="#1C274C" stroke-width="1.5"/></svg>
                </button>
                <button class="icon-btn delete-btn" data-id="${item.id}">
                    <svg width="20px" height="20px" viewBox="0 0 24 24" fill="none"><path d="M12 10V17M8 10V17M19 9H22M19 14H22M19 19H21M16 6V16.2C16 17.8802 16 18.7202 15.673 19.362C15.3854 19.9265 14.9265 20.3854 14.362 20.673C13.7202 21 12.8802 21 11.2 21H8.8C7.11984 21 6.27976 21 5.63803 20.673C5.07354 20.3854 4.6146 19.9265 4.32698 19.362C4 18.7202 4 17.8802 4 16.2V6M2 6H18M14 6L13.7294 5.18807C13.4671 4.40125 13.3359 4.00784 13.0927 3.71698C12.8779 3.46013 12.6021 3.26132 12.2905 3.13878C11.9376 3 11.523 3 10.6936 3H9.30643C8.47705 3 8.06236 3 7.70951 3.13878C7.39792 3.26132 7.12208 3.46013 6.90729 3.71698C6.66405 4.00784 6.53292 4.40125 6.27064 5.18807L6 6" stroke="#ef4444" stroke-width="2"/></svg>
                </button>
            </td>
        `;
        tableBody.appendChild(tr);
    });

    document.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            deleteIdTarget = e.currentTarget.getAttribute('data-id');
            deleteModal.classList.remove('hidden'); // Hiện popup tùy chỉnh
        });
    });

    document.querySelectorAll('.edit-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = e.currentTarget.getAttribute('data-id');
            const target = shortcuts.find(s => s.id === id);
            if(target) {
                editingDocId = id;
                editShortcutInput.value = target.shortcut;
                editTextInput.value = target.text;
                editShortcutError.classList.add('hidden');
                editModal.classList.remove('hidden');
            }
        });
    });
}

document.getElementById('confirm-delete-yes').addEventListener('click', async () => {
    if (deleteIdTarget && currentUser) {
        await db.collection('artifacts').doc(appId).collection('users').doc(currentUser.uid).collection('shortcuts').doc(deleteIdTarget).delete();
        deleteModal.classList.add('hidden');
        deleteIdTarget = null;
    }
});
document.getElementById('confirm-delete-no').addEventListener('click', () => {
    deleteModal.classList.add('hidden');
    deleteIdTarget = null;
});

addForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentUser || !shortcutError.classList.contains('hidden')) return;

    const val = shortcutInput.value.trim();
    const txt = document.getElementById('text-input').value.trim();
    const btn = document.getElementById('add-btn');

    btn.innerText = 'Đang lưu...'; btn.disabled = true;
    try {
        await db.collection('artifacts').doc(appId).collection('users').doc(currentUser.uid).collection('shortcuts').doc().set({
            shortcut: val, text: txt, createdAt: Date.now()
        });
        shortcutInput.value = ''; document.getElementById('text-input').value = '';
        document.getElementById('save-status').style.display = 'block';
        setTimeout(() => document.getElementById('save-status').style.display = 'none', 3000);
    } finally {
        btn.innerText = 'Lưu phím tắt'; btn.disabled = false;
    }
});

document.getElementById('save-edit-btn').addEventListener('click', async () => {
    if (!currentUser || !editingDocId || !editShortcutError.classList.contains('hidden')) return;
    
    const newVal = editShortcutInput.value.trim();
    const newTxt = editTextInput.value.trim();
    if (!newVal || !newTxt) return;

    try {
        await db.collection('artifacts').doc(appId).collection('users').doc(currentUser.uid).collection('shortcuts').doc(editingDocId).update({
            shortcut: newVal,
            text: newTxt
        });
        editModal.classList.add('hidden');
        editingDocId = null;
    } catch (e) { alert(e.message); }
});

document.getElementById('cancel-edit-btn').addEventListener('click', () => {
    editModal.classList.add('hidden');
    editingDocId = null;
});