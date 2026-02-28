// Admin Panel JavaScript
class AdminPanel {
    constructor() {
        this.currentUser = null;
        this.authToken = localStorage.getItem('adminToken');
        this.init();
    }

    init() {
        this.checkAuthStatus();
        this.bindEvents();
    }

    // Check if user is authenticated
    async checkAuthStatus() {
        try {
            const response = await fetch('/api/auth/status');
            const data = await response.json();
            
            if (data.authenticated) {
                this.currentUser = data.user;
                this.showDashboard();
            } else {
                this.showLogin();
            }
        } catch (error) {
            console.error('Auth check failed:', error);
            this.showLogin();
        }
    }

    // Bind event listeners
    bindEvents() {
        // Login form
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            loginForm.addEventListener('submit', (e) => this.handleLogin(e));
        }

        // Logout button
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.handleLogout());
        }

        // Navigation tabs
        const navBtns = document.querySelectorAll('.nav-btn');
        navBtns.forEach(btn => {
            btn.addEventListener('click', (e) => this.switchTab(e.target.dataset.tab));
        });

        // Upload form
        const uploadForm = document.getElementById('uploadForm');
        if (uploadForm) {
            uploadForm.addEventListener('submit', (e) => this.handleUpload(e));
        }

        // File input change
        const videoFile = document.getElementById('videoFile');
        if (videoFile) {
            videoFile.addEventListener('change', (e) => this.handleFileSelect(e));
        }

        // Refresh videos button
        const refreshBtn = document.getElementById('refreshVideos');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => this.loadVideos());
        }

        // System actions
        const cleanupBtn = document.getElementById('cleanupBtn');
        if (cleanupBtn) {
            cleanupBtn.addEventListener('click', () => this.handleCleanup());
        }

        const backupBtn = document.getElementById('backupBtn');
        if (backupBtn) {
            backupBtn.addEventListener('click', () => this.handleBackup());
        }

        // Modal events
        const modal = document.getElementById('editModal');
        const modalClose = document.querySelectorAll('.modal-close');
        modalClose.forEach(btn => {
            btn.addEventListener('click', () => this.closeModal());
        });

        // Edit form
        const editForm = document.getElementById('editForm');
        if (editForm) {
            editForm.addEventListener('submit', (e) => this.handleEdit(e));
        }

        // Click outside modal to close
        window.addEventListener('click', (e) => {
            if (e.target === modal) {
                this.closeModal();
            }
        });
    }

    // Show login screen
    showLogin() {
        document.getElementById('loginScreen').style.display = 'flex';
        document.getElementById('adminDashboard').style.display = 'none';
    }

    // Show dashboard
    showDashboard() {
        document.getElementById('loginScreen').style.display = 'none';
        document.getElementById('adminDashboard').style.display = 'block';
        
        if (this.currentUser) {
            document.getElementById('welcomeUser').textContent = `Welcome, ${this.currentUser.username}`;
        }

        // Load initial data
        this.loadVideos();
        this.loadStats();
        this.loadSystemInfo();
    }

    // Handle login
    async handleLogin(e) {
        e.preventDefault();
        
        const formData = new FormData(e.target);
        const credentials = {
            username: formData.get('username'),
            password: formData.get('password')
        };

        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(credentials)
            });

            const data = await response.json();

            if (data.success) {
                this.currentUser = data.user;
                this.authToken = data.token;
                localStorage.setItem('adminToken', data.token);
                this.showDashboard();
                this.hideError('loginError');
            } else {
                this.showError('loginError', data.message || 'Login failed');
            }
        } catch (error) {
            console.error('Login error:', error);
            this.showError('loginError', 'Network error. Please try again.');
        }
    }

    // Handle logout
    async handleLogout() {
        try {
            await fetch('/api/auth/logout', { method: 'POST' });
        } catch (error) {
            console.error('Logout error:', error);
        }

        this.currentUser = null;
        this.authToken = null;
        localStorage.removeItem('adminToken');
        this.showLogin();
    }

    // Switch tabs
    switchTab(tabName) {
        // Update navigation
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

        // Update content
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });
        document.getElementById(`${tabName}Tab`).classList.add('active');

        // Load tab-specific data
        switch (tabName) {
            case 'manage':
                this.loadVideos();
                break;
            case 'stats':
                this.loadStats();
                break;
            case 'system':
                this.loadSystemInfo();
                this.loadActivityLog();
                break;
        }
    }

    // Handle file selection
    handleFileSelect(e) {
        const file = e.target.files[0];
        const display = document.querySelector('.file-input-display span');
        
        if (file) {
            display.textContent = `Selected: ${file.name} (${this.formatFileSize(file.size)})`;
        } else {
            display.textContent = 'Choose video file or drag & drop';
        }
    }

    // Handle video upload
    async handleUpload(e) {
        e.preventDefault();
        
        const formData = new FormData(e.target);
        const progressContainer = document.getElementById('uploadProgress');
        const progressFill = document.querySelector('.progress-fill');
        const progressText = document.querySelector('.progress-text');
        const resultContainer = document.getElementById('uploadResult');

        // Show progress
        progressContainer.style.display = 'block';
        resultContainer.style.display = 'none';

        try {
            const xhr = new XMLHttpRequest();
            
            // Upload progress
            xhr.upload.addEventListener('progress', (e) => {
                if (e.lengthComputable) {
                    const percentComplete = (e.loaded / e.total) * 100;
                    progressFill.style.width = percentComplete + '%';
                    progressText.textContent = `Uploading... ${Math.round(percentComplete)}%`;
                }
            });

            // Upload complete
            xhr.addEventListener('load', () => {
                progressContainer.style.display = 'none';
                
                if (xhr.status === 200) {
                    const response = JSON.parse(xhr.responseText);
                    if (response.success) {
                        this.showResult(resultContainer, 'success', response.message);
                        e.target.reset();
                        document.querySelector('.file-input-display span').textContent = 'Choose video file or drag & drop';
                        this.loadVideos(); // Refresh video list
                    } else {
                        this.showResult(resultContainer, 'error', response.message || 'Upload failed');
                    }
                } else {
                    this.showResult(resultContainer, 'error', 'Upload failed. Please try again.');
                }
            });

            // Upload error
            xhr.addEventListener('error', () => {
                progressContainer.style.display = 'none';
                this.showResult(resultContainer, 'error', 'Network error during upload');
            });

            // Start upload
            xhr.open('POST', '/api/videos/upload');
            xhr.send(formData);

        } catch (error) {
            console.error('Upload error:', error);
            progressContainer.style.display = 'none';
            this.showResult(resultContainer, 'error', 'Upload failed');
        }
    }

    // Load videos list
    async loadVideos() {
        const container = document.getElementById('videosList');
        const loading = document.getElementById('videosLoading');
        
        loading.style.display = 'block';
        container.innerHTML = '';

        try {
            const response = await fetch('/api/admin/videos', {
                headers: this.getAuthHeaders()
            });
            const data = await response.json();

            loading.style.display = 'none';

            if (data.success) {
                if (data.videos.length === 0) {
                    container.innerHTML = '<div class="loading">No videos uploaded yet</div>';
                } else {
                    container.innerHTML = data.videos.map(video => this.renderVideoItem(video)).join('');
                    this.bindVideoActions();
                }
            } else {
                container.innerHTML = '<div class="loading">Failed to load videos</div>';
            }
        } catch (error) {
            console.error('Load videos error:', error);
            loading.style.display = 'none';
            container.innerHTML = '<div class="loading">Error loading videos</div>';
        }
    }

    // Render video item
    renderVideoItem(video) {
        const uploadDate = new Date(video.uploadDate).toLocaleDateString();
        const fileSize = this.formatFileSize(video.size);
        const duration = video.duration ? this.formatDuration(video.duration) : 'Unknown';
        const views = video.views || 0;
        const tags = video.tags || [];

        return `
            <div class="video-item" data-video-id="${video.id}">
                <div class="video-thumbnail">
                    <i class="fas fa-play"></i>
                </div>
                <div class="video-info">
                    <h3>${this.escapeHtml(video.title)}</h3>
                    <div class="video-meta">
                        <span><i class="fas fa-calendar"></i> ${uploadDate}</span> •
                        <span><i class="fas fa-hdd"></i> ${fileSize}</span> •
                        <span><i class="fas fa-clock"></i> ${duration}</span> •
                        <span><i class="fas fa-eye"></i> ${views} views</span>
                    </div>
                    ${video.description ? `<div class="video-description">${this.escapeHtml(video.description)}</div>` : ''}
                    ${tags.length > 0 ? `
                        <div class="video-tags">
                            ${tags.map(tag => `<span class="tag">${this.escapeHtml(tag)}</span>`).join('')}
                        </div>
                    ` : ''}
                </div>
                <div class="video-actions">
                    <button class="btn btn-secondary edit-video" data-video-id="${video.id}">
                        <i class="fas fa-edit"></i> Edit
                    </button>
                    <button class="btn btn-danger delete-video" data-video-id="${video.id}">
                        <i class="fas fa-trash"></i> Delete
                    </button>
                </div>
            </div>
        `;
    }

    // Bind video action buttons
    bindVideoActions() {
        // Edit buttons
        document.querySelectorAll('.edit-video').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const videoId = e.target.dataset.videoId;
                this.openEditModal(videoId);
            });
        });

        // Delete buttons
        document.querySelectorAll('.delete-video').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const videoId = e.target.dataset.videoId;
                this.deleteVideo(videoId);
            });
        });
    }

    // Open edit modal
    async openEditModal(videoId) {
        try {
            const response = await fetch(`/api/videos/${videoId}`);
            const data = await response.json();

            if (data.success) {
                const video = data.video;
                document.getElementById('editVideoId').value = video.id;
                document.getElementById('editTitle').value = video.title;
                document.getElementById('editDescription').value = video.description || '';
                document.getElementById('editTags').value = (video.tags || []).join(', ');
                
                document.getElementById('editModal').style.display = 'flex';
            }
        } catch (error) {
            console.error('Error loading video for edit:', error);
        }
    }

    // Close modal
    closeModal() {
        document.getElementById('editModal').style.display = 'none';
    }

    // Handle edit form submission
    async handleEdit(e) {
        e.preventDefault();
        
        const formData = new FormData(e.target);
        const videoId = formData.get('videoId');
        const updateData = {
            title: formData.get('title'),
            description: formData.get('description'),
            tags: formData.get('tags')
        };

        try {
            const response = await fetch(`/api/videos/${videoId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    ...this.getAuthHeaders()
                },
                body: JSON.stringify(updateData)
            });

            const data = await response.json();

            if (data.success) {
                this.closeModal();
                this.loadVideos();
                this.showNotification('Video updated successfully', 'success');
            } else {
                this.showNotification(data.message || 'Update failed', 'error');
            }
        } catch (error) {
            console.error('Edit error:', error);
            this.showNotification('Network error during update', 'error');
        }
    }

    // Delete video
    async deleteVideo(videoId) {
        if (!confirm('Are you sure you want to delete this video? This action cannot be undone.')) {
            return;
        }

        try {
            const response = await fetch(`/api/videos/${videoId}`, {
                method: 'DELETE',
                headers: this.getAuthHeaders()
            });

            const data = await response.json();

            if (data.success) {
                this.loadVideos();
                this.showNotification('Video deleted successfully', 'success');
            } else {
                this.showNotification(data.message || 'Delete failed', 'error');
            }
        } catch (error) {
            console.error('Delete error:', error);
            this.showNotification('Network error during delete', 'error');
        }
    }

    // Load statistics
    async loadStats() {
        try {
            const response = await fetch('/api/videos/admin/stats', {
                headers: this.getAuthHeaders()
            });
            const data = await response.json();

            if (data.success) {
                const stats = data.stats;
                
                document.getElementById('totalVideos').textContent = stats.totalVideos;
                document.getElementById('totalSize').textContent = this.formatFileSize(stats.totalSize);
                document.getElementById('totalViews').textContent = stats.totalViews;
                document.getElementById('avgSize').textContent = this.formatFileSize(stats.averageSize);

                // Recent uploads
                const recentContainer = document.getElementById('recentUploads');
                recentContainer.innerHTML = stats.recentUploads.map(video => `
                    <div class="recent-item">
                        <h4>${this.escapeHtml(video.title)}</h4>
                        <p>Uploaded ${new Date(video.uploadDate).toLocaleDateString()}</p>
                    </div>
                `).join('');

                // Popular videos
                const popularContainer = document.getElementById('popularVideos');
                popularContainer.innerHTML = stats.popularVideos.map(video => `
                    <div class="popular-item">
                        <h4>${this.escapeHtml(video.title)}</h4>
                        <p>${video.views || 0} views</p>
                    </div>
                `).join('');
            }
        } catch (error) {
            console.error('Stats error:', error);
        }
    }

    // Load system information
    async loadSystemInfo() {
        try {
            const response = await fetch('/api/admin/system', {
                headers: this.getAuthHeaders()
            });
            const data = await response.json();

            if (data.success) {
                const system = data.system;
                const container = document.getElementById('systemInfo');
                
                container.innerHTML = `
                    <div class="system-info-item">
                        <strong>Videos</strong>
                        <span>${system.videoCount}</span>
                    </div>
                    <div class="system-info-item">
                        <strong>Storage Used</strong>
                        <span>${this.formatFileSize(system.totalStorageUsed)}</span>
                    </div>
                    <div class="system-info-item">
                        <strong>Server Uptime</strong>
                        <span>${this.formatDuration(system.serverUptime)}</span>
                    </div>
                    <div class="system-info-item">
                        <strong>Memory Usage</strong>
                        <span>${this.formatFileSize(system.memoryUsage.used)}</span>
                    </div>
                    <div class="system-info-item">
                        <strong>Node.js Version</strong>
                        <span>${system.nodeVersion}</span>
                    </div>
                    <div class="system-info-item">
                        <strong>Platform</strong>
                        <span>${system.platform}</span>
                    </div>
                `;
            }
        } catch (error) {
            console.error('System info error:', error);
        }
    }

    // Load activity log
    async loadActivityLog() {
        try {
            const response = await fetch('/api/admin/logs', {
                headers: this.getAuthHeaders()
            });
            const data = await response.json();

            if (data.success) {
                const container = document.getElementById('activityLog');
                
                if (data.activities.length === 0) {
                    container.innerHTML = '<div class="loading">No activity recorded</div>';
                } else {
                    container.innerHTML = data.activities.map(activity => `
                        <div class="activity-item">
                            <div class="activity-details">
                                <h4>${activity.details}</h4>
                                <p>by ${activity.user}</p>
                            </div>
                            <div class="activity-time">
                                ${new Date(activity.timestamp).toLocaleString()}
                            </div>
                        </div>
                    `).join('');
                }
            }
        } catch (error) {
            console.error('Activity log error:', error);
        }
    }

    // Handle cleanup
    async handleCleanup() {
        if (!confirm('This will remove orphaned files. Continue?')) {
            return;
        }

        try {
            const response = await fetch('/api/admin/cleanup', {
                method: 'POST',
                headers: this.getAuthHeaders()
            });
            const data = await response.json();

            if (data.success) {
                this.showNotification(`Cleanup completed. Removed ${data.cleanedFiles} files (${this.formatFileSize(data.cleanedSize)})`, 'success');
                this.loadSystemInfo();
            } else {
                this.showNotification(data.message || 'Cleanup failed', 'error');
            }
        } catch (error) {
            console.error('Cleanup error:', error);
            this.showNotification('Network error during cleanup', 'error');
        }
    }

    // Handle backup download
    async handleBackup() {
        try {
            const response = await fetch('/api/admin/backup', {
                headers: this.getAuthHeaders()
            });

            if (response.ok) {
                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `novacrestx-backup-${new Date().toISOString().split('T')[0]}.json`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                window.URL.revokeObjectURL(url);
                
                this.showNotification('Backup downloaded successfully', 'success');
            } else {
                this.showNotification('Backup download failed', 'error');
            }
        } catch (error) {
            console.error('Backup error:', error);
            this.showNotification('Network error during backup', 'error');
        }
    }

    // Utility functions
    getAuthHeaders() {
        return this.authToken ? { 'Authorization': `Bearer ${this.authToken}` } : {};
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    formatDuration(seconds) {
        if (!seconds) return 'Unknown';
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = Math.floor(seconds % 60);
        
        if (hours > 0) {
            return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
        } else {
            return `${minutes}:${secs.toString().padStart(2, '0')}`;
        }
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    showError(elementId, message) {
        const element = document.getElementById(elementId);
        element.textContent = message;
        element.style.display = 'block';
    }

    hideError(elementId) {
        const element = document.getElementById(elementId);
        element.style.display = 'none';
    }

    showResult(container, type, message) {
        container.className = `upload-result ${type === 'success' ? 'success-message' : 'error-message'}`;
        container.textContent = message;
        container.style.display = 'block';
    }

    showNotification(message, type) {
        // Simple notification - you could enhance this with a proper notification system
        alert(message);
    }
}

// Initialize admin panel when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new AdminPanel();
});
