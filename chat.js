// Chat functionality
const chatMessages = document.getElementById('chatMessages');
const chatInput = document.getElementById('chatInput');
const sendButton = document.getElementById('sendButton');
const newChatBtn = document.getElementById('newChatBtn');
const suggestedBtns = document.querySelectorAll('.suggested-btn');
const uploadButton = document.getElementById('uploadButton');
const fileInput = document.getElementById('fileInput');
const uploadedFilesContainer = document.getElementById('uploadedFiles');

let welcomeMessageVisible = true;
let isWaitingForResponse = false;
let uploadedFiles = [];

// Auto-resize textarea
chatInput.addEventListener('input', function() {
    this.style.height = 'auto';
    this.style.height = Math.min(this.scrollHeight, 120) + 'px';
});

// Send message on Enter (Shift+Enter for new line)
chatInput.addEventListener('keydown', function(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
});

// Send button click
sendButton.addEventListener('click', sendMessage);

// Suggested questions
suggestedBtns.forEach(btn => {
    btn.addEventListener('click', function() {
        const question = this.getAttribute('data-question');
        chatInput.value = question;
        sendMessage();
    });
});

// New chat button
newChatBtn.addEventListener('click', function() {
    if (confirm('Start a new chat? This will clear the current conversation.')) {
        startNewChat();
    }
});

// Send message function
async function sendMessage() {
    const message = chatInput.value.trim();
    
    // Allow sending even with just files (no message)
    if ((!message && uploadedFiles.length === 0) || isWaitingForResponse) {
        return;
    }

    // Hide welcome message
    if (welcomeMessageVisible) {
        const welcomeMsg = document.querySelector('.welcome-message');
        if (welcomeMsg) {
            welcomeMsg.style.display = 'none';
            welcomeMessageVisible = false;
        }
    }

    // Prepare message with file info
    let messageToSend = message;
    if (uploadedFiles.length > 0) {
        const fileNames = uploadedFiles.map(f => f.name).join(', ');
        messageToSend = message ? `${message}\n\n[Attached files: ${fileNames}]` : `[Attached files: ${fileNames}]`;
    }

    // Clear input
    chatInput.value = '';
    chatInput.style.height = 'auto';
    
    // Disable input
    chatInput.disabled = true;
    sendButton.disabled = true;
    uploadButton.disabled = true;
    isWaitingForResponse = true;

    // Add user message with file attachments
    addMessage(messageToSend, 'user', uploadedFiles);

    // Show typing indicator
    const typingIndicator = showTypingIndicator();
    
    try {
        // Prepare form data for file upload
        const formData = new FormData();
        formData.append('message', message || '');
        
        uploadedFiles.forEach((file, index) => {
            formData.append(`file${index}`, file);
        });

        // Send message and files to AI
        const response = await fetch('/api/chat', {
            method: 'POST',
            credentials: 'include',
            body: formData
        });

        // Remove typing indicator
        typingIndicator.remove();

        const data = await response.json();

        if (data.success) {
            // Add AI response
            addMessage(data.response, 'ai');
        } else {
            addMessage('Sorry, I encountered an error. Please try again.', 'ai');
        }
    } catch (error) {
        console.error('Chat error:', error);
        typingIndicator.remove();
        addMessage('Sorry, I\'m having trouble connecting. Please check your internet connection and try again.', 'ai');
    } finally {
        // Clear uploaded files
        uploadedFiles = [];
        uploadedFilesContainer.innerHTML = '';
        
        // Re-enable input
        chatInput.disabled = false;
        sendButton.disabled = false;
        uploadButton.disabled = false;
        isWaitingForResponse = false;
        chatInput.focus();
    }
}

// Add message to chat
function addMessage(text, sender, files = []) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${sender}`;

    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = sender === 'user' ? 'U' : 'AI';

    const content = document.createElement('div');
    content.className = 'message-content';

    const bubble = document.createElement('div');
    bubble.className = 'message-bubble';

    const textDiv = document.createElement('div');
    textDiv.className = 'message-text';
    
    // Add file attachments if any
    if (files && files.length > 0) {
        const filesDiv = document.createElement('div');
        filesDiv.className = 'message-files';
        filesDiv.style.cssText = 'margin-bottom: 10px; padding-bottom: 10px; border-bottom: 1px solid rgba(255,255,255,0.1);';
        
        files.forEach(file => {
            const fileDiv = document.createElement('div');
            fileDiv.style.cssText = 'display: flex; align-items: center; gap: 8px; margin-bottom: 8px; font-size: 13px;';
            fileDiv.innerHTML = `
                ${getFileIcon(file.name)}
                <span>${file.name}</span>
                <span style="color: rgba(255,255,255,0.5); font-size: 11px;">(${formatFileSize(file.size)})</span>
            `;
            filesDiv.appendChild(fileDiv);
        });
        
        textDiv.appendChild(filesDiv);
    }
    
    // Add message text
    const messageText = document.createElement('div');
    messageText.textContent = text.replace(/\[Attached files:.*?\]/g, '').trim() || (files.length > 0 ? 'Files attached' : '');
    textDiv.appendChild(messageText);

    const timeDiv = document.createElement('div');
    timeDiv.className = 'message-time';
    timeDiv.textContent = new Date().toLocaleTimeString('en-US', { 
        hour: '2-digit', 
        minute: '2-digit' 
    });

    bubble.appendChild(textDiv);
    bubble.appendChild(timeDiv);
    content.appendChild(bubble);
    messageDiv.appendChild(avatar);
    messageDiv.appendChild(content);

    chatMessages.appendChild(messageDiv);
    
    // Scroll to bottom
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Show typing indicator
function showTypingIndicator() {
    const typingDiv = document.createElement('div');
    typingDiv.className = 'typing-indicator';

    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = 'AI';

    const dotsDiv = document.createElement('div');
    dotsDiv.className = 'typing-dots';

    for (let i = 0; i < 3; i++) {
        const dot = document.createElement('div');
        dot.className = 'typing-dot';
        dotsDiv.appendChild(dot);
    }

    typingDiv.appendChild(avatar);
    typingDiv.appendChild(dotsDiv);
    chatMessages.appendChild(typingDiv);
    
    // Scroll to bottom
    chatMessages.scrollTop = chatMessages.scrollHeight;

    return typingDiv;
}

// Start new chat
function startNewChat() {
    // Clear messages
    chatMessages.innerHTML = '';
    
    // Clear uploaded files
    uploadedFiles = [];
    uploadedFilesContainer.innerHTML = '';
    
    // Show welcome message
    const welcomeMsg = document.createElement('div');
    welcomeMsg.className = 'welcome-message';
    welcomeMsg.innerHTML = `
        <div class="welcome-icon">
            <svg width="60" height="60" viewBox="0 0 60 60" fill="none">
                <circle cx="30" cy="30" r="30" fill="rgba(255, 215, 0, 0.1)"/>
                <path d="M30 15C21.7157 15 15 21.7157 15 30C15 38.2843 21.7157 45 30 45C38.2843 45 45 38.2843 45 30C45 21.7157 38.2843 15 30 15Z" stroke="#FFD700" stroke-width="2"/>
                <path d="M25 30L28 33L35 26" stroke="#FFD700" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
        </div>
        <h2>Welcome to AI Legal Assistant</h2>
        <p>I'm here to help you understand your legal rights and answer your questions. Ask me anything about legal matters!</p>
        <div class="suggested-questions">
            <button class="suggested-btn" data-question="What are my rights as a tenant?">What are my rights as a tenant?</button>
            <button class="suggested-btn" data-question="How do I file a complaint?">How do I file a complaint?</button>
            <button class="suggested-btn" data-question="What is the difference between civil and criminal law?">What is the difference between civil and criminal law?</button>
            <button class="suggested-btn" data-question="How do contracts work?">How do contracts work?</button>
        </div>
    `;
    chatMessages.appendChild(welcomeMsg);
    welcomeMessageVisible = true;

    // Reattach event listeners to suggested buttons
    const newSuggestedBtns = welcomeMsg.querySelectorAll('.suggested-btn');
    newSuggestedBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const question = this.getAttribute('data-question');
            chatInput.value = question;
            sendMessage();
        });
    });
}

// File upload functionality
uploadButton.addEventListener('click', () => {
    fileInput.click();
});

fileInput.addEventListener('change', (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 0) {
        handleFileUpload(files);
    }
    // Reset input to allow selecting the same file again
    fileInput.value = '';
});

function handleFileUpload(files) {
    files.forEach(file => {
        // Check file size (max 10MB)
        if (file.size > 10 * 1024 * 1024) {
            alert(`File "${file.name}" is too large. Maximum size is 10MB.`);
            return;
        }

        // Check file type
        const allowedTypes = ['pdf', 'doc', 'docx', 'txt', 'jpg', 'jpeg', 'png'];
        const fileExtension = file.name.split('.').pop().toLowerCase();
        if (!allowedTypes.includes(fileExtension)) {
            alert(`File type "${fileExtension}" is not supported. Allowed types: PDF, DOC, DOCX, TXT, JPG, JPEG, PNG`);
            return;
        }

        // Check if file already uploaded
        if (uploadedFiles.find(f => f.name === file.name && f.size === file.size)) {
            return;
        }

        // Add to uploaded files array
        uploadedFiles.push(file);
        displayUploadedFile(file);
    });
}

function displayUploadedFile(file) {
    const fileItem = document.createElement('div');
    fileItem.className = 'file-item';
    fileItem.dataset.fileName = file.name;

    const fileIcon = getFileIcon(file.name);
    const fileSize = formatFileSize(file.size);

    fileItem.innerHTML = `
        ${fileIcon}
        <span class="file-name" title="${file.name}">${file.name}</span>
        <span class="file-size">${fileSize}</span>
        <button class="file-remove" onclick="removeFile('${file.name}', ${file.size})">
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M9 3L3 9M3 3L9 9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
        </button>
    `;

    uploadedFilesContainer.appendChild(fileItem);
}

function getFileIcon(fileName) {
    const extension = fileName.split('.').pop().toLowerCase();
    const icons = {
        pdf: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M3 2H10L13 5V14H3V2Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M10 2V5H13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
        doc: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M3 2H10L13 5V14H3V2Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M10 2V5H13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M5 8H11M5 10H9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>`,
        docx: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M3 2H10L13 5V14H3V2Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M10 2V5H13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M5 8H11M5 10H9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>`,
        txt: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M3 2H13V14H3V2Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M5 6H11M5 8H11M5 10H9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>`,
        jpg: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <rect x="2" y="2" width="12" height="12" rx="2" stroke="currentColor" stroke-width="1.5"/>
            <circle cx="6" cy="6" r="1.5" fill="currentColor"/>
            <path d="M2 10L5 7L8 10L13 5V14H2V10Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
        jpeg: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <rect x="2" y="2" width="12" height="12" rx="2" stroke="currentColor" stroke-width="1.5"/>
            <circle cx="6" cy="6" r="1.5" fill="currentColor"/>
            <path d="M2 10L5 7L8 10L13 5V14H2V10Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
        png: `<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <rect x="2" y="2" width="12" height="12" rx="2" stroke="currentColor" stroke-width="1.5"/>
            <circle cx="6" cy="6" r="1.5" fill="currentColor"/>
            <path d="M2 10L5 7L8 10L13 5V14H2V10Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`
    };

    return icons[extension] || `<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path d="M3 2H10L13 5V14H3V2Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M10 2V5H13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

function removeFile(fileName, fileSize) {
    uploadedFiles = uploadedFiles.filter(f => !(f.name === fileName && f.size === fileSize));
    const fileItem = document.querySelector(`.file-item[data-file-name="${fileName}"]`);
    if (fileItem) {
        fileItem.remove();
    }
}

// Make removeFile available globally
window.removeFile = removeFile;

