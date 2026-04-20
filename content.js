let activeShortcuts = [];
let fastBuffer = "";
let lastKeyTime = 0;
let isReplacing = false; 

chrome.storage.local.get(['shortcuts'], (res) => {
    if (res.shortcuts) activeShortcuts = res.shortcuts;
});

chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.shortcuts) {
        activeShortcuts = changes.shortcuts.newValue || [];
    }
});

document.addEventListener('keydown', function(e) {
    if (isReplacing) return;

    const now = Date.now();
    if (now - lastKeyTime > 2000) fastBuffer = "";
    lastKeyTime = now;

    if (e.key.length === 1) {
        fastBuffer += e.key;
    } else if (e.key === 'Backspace') {
        fastBuffer = fastBuffer.slice(0, -1);
    }
    
    if (fastBuffer.length > 50) fastBuffer = fastBuffer.slice(-50);
}, true);

function isWordBoundary(char) {
    if (!char) return true; 
    return /[\s\n\t.,;:!?()\[\]"']/.test(char); 
}

document.addEventListener('input', async function(e) {
    if (isReplacing) return;

    const target = e.target;
    const isInput = target.tagName === 'TEXTAREA' || 
                    target.tagName === 'INPUT' || 
                    target.isContentEditable;
                    
    if (!isInput || activeShortcuts.length === 0) return;

    const text = target.value !== undefined ? target.value : target.textContent;
    
    for (let i = 0; i < activeShortcuts.length; i++) {
        const s = activeShortcuts[i];
        const shortcutStr = s.shortcut;
        
        if (!fastBuffer.endsWith(shortcutStr)) continue;
        if (!text.endsWith(shortcutStr)) continue;

        const charBeforeShortcut = text.slice(0, -shortcutStr.length).slice(-1);
        
        if (isWordBoundary(charBeforeShortcut)) {
            isReplacing = true;

            try {
                let replacementText = s.text;

                if (replacementText.includes('%clipboard%')) {
                    try {
                        const clipboardText = await navigator.clipboard.readText();
                        replacementText = replacementText.replace(/%clipboard%/g, clipboardText);
                    } catch (error) {
                        console.error('Không thể đọc clipboard:', error);
                        replacementText = replacementText.replace(/%clipboard%/g, "[Lỗi đọc Clipboard]");
                    }
                }

                if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
                    target.value = text.slice(0, -shortcutStr.length) + replacementText;
                    target.dispatchEvent(new Event('input', { bubbles: true }));
                    target.dispatchEvent(new Event('change', { bubbles: true }));
                } else {
                    for (let k = 0; k < shortcutStr.length; k++) {
                        document.execCommand('delete', false, null);
                    }
                    document.execCommand('insertText', false, replacementText);
                }
                
                fastBuffer = "";
                
            } finally {
                setTimeout(() => {
                    isReplacing = false;
                }, 50);
            }
            break; 
        }
    }
}, true);