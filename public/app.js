let token = localStorage.getItem('token');
let currentUser = localStorage.getItem('username');

// --- Initialization ---
function init() {
    if (token) {
        document.getElementById('auth-section').classList.add('hidden');
        document.getElementById('user-section').classList.remove('hidden');
        document.getElementById('create-post-section').classList.remove('hidden');
        document.getElementById('welcome-msg').innerText = `Welcome, ${currentUser}!`;
    }
    loadPosts();
}

// --- API Helpers ---
async function apiCall(endpoint, method = 'GET', body = null) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    
    const options = { method, headers };
    if (body) options.body = JSON.stringify(body);
    
    const res = await fetch(endpoint, options);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'API Error');
    return data;
}

// --- Authentication ---
async function register() {
    const u = document.getElementById('username').value;
    const p = document.getElementById('password').value;
    try {
        await apiCall('/api/register', 'POST', { username: u, password: p });
        alert('Registered! You can now log in.');
    } catch (e) { alert(e.message); }
}

async function login() {
    const u = document.getElementById('username').value;
    const p = document.getElementById('password').value;
    try {
        const data = await apiCall('/api/login', 'POST', { username: u, password: p });
        localStorage.setItem('token', data.token);
        localStorage.setItem('username', data.username);
        location.reload();
    } catch (e) { alert(e.message); }
}

function logout() {
    localStorage.clear();
    location.reload();
}

// --- Posts & Comments ---
async function createPost() {
    const title = document.getElementById('post-title').value;
    const content = document.getElementById('post-content').value;
    try {
        await apiCall('/api/posts', 'POST', { title, content });
        location.reload();
    } catch (e) { alert(e.message); }
}

async function deletePost(id) {
    try {
        await apiCall(`/api/posts/${id}`, 'DELETE');
        loadPosts();
    } catch (e) { alert(e.message); }
}

async function loadPosts() {
    const container = document.getElementById('posts-container');
    container.innerHTML = 'Loading...';
    try {
        const posts = await apiCall('/api/posts');
        container.innerHTML = '';
        posts.forEach(post => {
            const div = document.createElement('div');
            div.className = 'post';
            div.innerHTML = `
                ${currentUser === post.username ? `<button class="delete-btn" onclick="deletePost(${post.id})">Delete</button>` : ''}
                <h3>${post.title}</h3>
                <small>By ${post.username}</small>
                <p>${post.content}</p>
                <div class="comments-section" id="comments-${post.id}"></div>
                ${token ? `
                <input type="text" id="comment-input-${post.id}" placeholder="Write a comment...">
                <button onclick="addComment(${post.id})">Comment</button>
                ` : '<p><i>Log in to comment</i></p>'}
            `;
            container.appendChild(div);
            loadComments(post.id);
        });
    } catch (e) { container.innerHTML = 'Failed to load posts.'; }
}

async function loadComments(postId) {
    const container = document.getElementById(`comments-${postId}`);
    try {
        const comments = await apiCall(`/api/posts/${postId}/comments`);
        container.innerHTML = comments.map(c => `
            <div class="comment"><strong>${c.username}:</strong> ${c.content}</div>
        `).join('');
    } catch (e) { console.error(e); }
}

async function addComment(postId) {
    const input = document.getElementById(`comment-input-${postId}`);
    try {
        await apiCall(`/api/posts/${postId}/comments`, 'POST', { content: input.value });
        input.value = '';
        loadComments(postId);
    } catch (e) { alert(e.message); }
}

init();
