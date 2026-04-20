const auth = window.auth;
const db = window.db;
const appId = window.appId;

const authView = document.getElementById('auth-view');
const mainView = document.getElementById('main-view');
const authForm = document.getElementById('auth-form');
const toggleAuthBtn = document.getElementById('toggle-auth-btn');
const confirmPassGroup = document.getElementById('confirm-pass-group');
const authBtn = document.getElementById('auth-btn');
const authToggleText = document.getElementById('auth-toggle-text');
const errorMsg = document.getElementById('auth-error');
const searchInput = document.getElementById('search-input');
const shortcutList = document.getElementById('shortcut-list');
const userEmailDisplay = document.getElementById('user-email-display');

let isRegisterMode = false;
let shortcuts = [];
let unsubscribeDb = null;

const cachedEmail = localStorage.getItem('meou_user_email');
if (cachedEmail) {
    mainView.classList.remove('hidden');
    userEmailDisplay.innerText = `Đang dùng: ${cachedEmail}`;
    loadShortcutsFromLocal();
} else {
    authView.classList.remove('hidden');
}

auth.onAuthStateChanged((user) => {
    if (user && user.emailVerified) {
        localStorage.setItem('meou_user_email', user.email);
        showMainView(user);
        startDatabaseSync(user.uid);
    } else {
        localStorage.removeItem('meou_user_email');
        showAuthView();
        if (unsubscribeDb) unsubscribeDb();
    }
});

function startDatabaseSync(userId) {
    if (unsubscribeDb) unsubscribeDb();

    unsubscribeDb = db.collection('artifacts')
        .doc(appId)
        .collection('users')
        .doc(userId)
        .collection('shortcuts')
        .onSnapshot((snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            data.sort((a, b) => a.shortcut.localeCompare(b.shortcut));
            
            chrome.storage.local.set({ shortcuts: data }, () => {
                shortcuts = data;
                renderShortcuts(shortcuts);
            });
        }, (error) => {
            console.error("Lỗi đồng bộ:", error);
        });
}

toggleAuthBtn.addEventListener('click', () => {
    isRegisterMode = !isRegisterMode;
    if (isRegisterMode) {
        confirmPassGroup.classList.remove('hidden');
        document.getElementById('confirm-password').required = true;
        authBtn.innerText = 'Tạo tài khoản';
        authToggleText.innerText = 'Đã có tài khoản?';
        toggleAuthBtn.innerText = 'Đăng nhập';
    } else {
        confirmPassGroup.classList.add('hidden');
        document.getElementById('confirm-password').required = false;
        authBtn.innerText = 'Đăng nhập';
        authToggleText.innerText = 'Chưa có tài khoản?';
        toggleAuthBtn.innerText = 'Đăng ký ngay';
    }
    errorMsg.innerText = '';
});

authForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('email').value.trim();
    const pass = document.getElementById('password').value;
    
    authBtn.disabled = true;
    authBtn.innerText = 'Đang xử lý...';
    errorMsg.innerText = '';
    errorMsg.style.color = 'red';

    if (isRegisterMode) {
        const confirmPass = document.getElementById('confirm-password').value;
        if (pass !== confirmPass) {
            errorMsg.innerText = 'Mật khẩu xác nhận không khớp!';
            resetBtn('Tạo tài khoản');
            return;
        }
        
        auth.createUserWithEmailAndPassword(email, pass)
            .then((userCredential) => {
                return userCredential.user.sendEmailVerification().then(() => {
                    auth.signOut();
                    errorMsg.style.color = '#10b981'; 
                    errorMsg.innerText = 'Đăng ký thành công! Hãy xác minh email trước khi đăng nhập.';
                    if(isRegisterMode) toggleAuthBtn.click();
                });
            })
            .catch((error) => {
                if (error.code === 'auth/email-already-in-use') {
                    errorMsg.innerText = 'Email đã được sử dụng, vui lòng sử dụng email khác';
                } else if (error.code === 'auth/weak-password') {
                    errorMsg.innerText = 'Mật khẩu quá yếu (tối thiểu 6 ký tự)';
                } else {
                    errorMsg.innerText = 'Lỗi: ' + error.message;
                }
                resetBtn('Tạo tài khoản');
            });
    } else {
        auth.signInWithEmailAndPassword(email, pass)
            .then((userCredential) => {
                if (!userCredential.user.emailVerified) {
                    auth.signOut(); 
                    errorMsg.innerText = 'Tài khoản chưa được xác minh!';
                    resetBtn('Đăng nhập');
                }
            })
            .catch(() => {
                errorMsg.innerText = 'Email hoặc mật khẩu không đúng!';
                resetBtn('Đăng nhập');
            });
    }
});

function resetBtn(text) {
    authBtn.disabled = false;
    authBtn.innerText = text;
}

document.getElementById('logout-btn').addEventListener('click', () => {
    auth.signOut().then(() => {
        localStorage.removeItem('meou_user_email');
        chrome.storage.local.remove('shortcuts');
        shortcutList.innerHTML = '';
    });
});

document.getElementById('open-options-btn').addEventListener('click', () => {
    if (chrome.runtime.openOptionsPage) chrome.runtime.openOptionsPage();
    else window.open(chrome.runtime.getURL('options.html'));
});

function showMainView(user) {
    authView.classList.add('hidden');
    mainView.classList.remove('hidden');
    userEmailDisplay.innerText = `Đang dùng: ${user.email}`;
    loadShortcutsFromLocal();
}

function showAuthView() {
    mainView.classList.add('hidden');
    authView.classList.remove('hidden');
    document.getElementById('password').value = '';
    resetBtn(isRegisterMode ? 'Tạo tài khoản' : 'Đăng nhập');
}

function loadShortcutsFromLocal() {
    chrome.storage.local.get(['shortcuts'], (res) => {
        shortcuts = res.shortcuts || [];
        renderShortcuts(shortcuts);
    });
}

function truncateText(text, maxWords = 5) {
    if (!text) return "";
    const words = text.trim().split(/\s+/);
    if (words.length <= maxWords) return text;
    return words.slice(0, maxWords).join(' ') + '...';
}

function renderShortcuts(data) {
    shortcutList.innerHTML = '';
    if (data.length === 0) {
        shortcutList.innerHTML = '<li style="padding: 20px; text-align: center; color: #999; font-size: 13px;">Chưa có dữ liệu đồng bộ.</li>';
        return;
    }
    data.forEach(item => {
        const li = document.createElement('li');
        li.className = 'shortcut-item';
        li.innerHTML = `
            <span class="tag">${item.shortcut}</span>
            <span style="color: #ccc;">-</span>
            <span class="text-muted" title="${item.text}">${truncateText(item.text, 5)}</span>
        `;
        shortcutList.appendChild(li);
    });
}

searchInput.addEventListener('input', (e) => {
    const term = e.target.value.toLowerCase();
    const filtered = shortcuts.filter(s => s.shortcut.toLowerCase().includes(term) || s.text.toLowerCase().includes(term));
    renderShortcuts(filtered);
});