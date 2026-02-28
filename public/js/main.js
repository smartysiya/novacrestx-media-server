// Main JavaScript for Public Gallery
class VideoGallery {
    constructor() {
        this.videos = [];
        this.filteredVideos = [];
        this.currentView = 'grid';
        this.currentSort = 'newest';
        this.searchQuery = '';
        this.videosPerPage = 12;
        this.currentPage = 1;
        this.init();
    }

    init() {
        this.bindEvents();
        this.loadVideos();
        this.loadStats();
    }

    // Bind event listeners
    bindEvents() {
        // Navigation smooth scroll
        document.querySelectorAll('a[href^="#"]').forEach(anchor => {
            anchor.addEventListener('click', (e) => {
                e.preventDefault();
                const target = document.querySelector(anchor.getAttribute('href'));
                if (target) {
                    target.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start'
                    });
                }
            });
        });

        // Search functionality
        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.searchQuery = e.target.value.toLowerCase();
                this.filterAndDisplayVideos();
            });
        }

        // Sort functionality
        const sortSelect = document.getElementById('sortSelect');
        if (sortSelect) {
            sortSelect.addEventListener('change', (e) => {
                this.currentSort = e.target.value;
                this.filterAndDisplayVideos();
            });
        }

        // View toggle
        document.querySelectorAll('.view-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const view = e.target.dataset.view;
                this.switchView(view);
            });
        });

        // Load more button
        const loadMoreBtn = document.getElementById('loadMoreBtn');
        if (loadMoreBtn) {
            loadMoreBtn.addEventListener('click', () => {
                this.loadMoreVideos();
            });
        }

        // Video modal events
        const modal = document.getElementById('videoModal');
        const modalClose = document.querySelector('.video-modal-close');
        const modalOverlay = document.querySelector('.video-modal-overlay');

        if (modalClose) {
            modalClose.addEventListener('click', () => this.closeVideoModal());
        }

        if (modalOverlay) {
            modalOverlay.addEventListener('click', () => this.closeVideoModal());
        }

        // Escape key to close modal
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.closeVideoModal();
            }
        });

        // Mobile menu toggle (if implemented)
        const mobileToggle = document.querySelector('.mobile-menu-toggle');
        if (mobileToggle) {
            mobileToggle.addEventListener('click', () => {
                // Mobile menu functionality can be added here
                console.log('Mobile menu toggle clicked');
            });
        }
    }

    // Load videos from API
    async loadVideos() {
        const loading = document.getElementById('galleryLoading');
        const videosGrid = document.getElementById('videosGrid');
        const noVideos = document.getElementById('noVideos');

        try {
            loading.style.display = 'block';
            videosGrid.style.display = 'none';
            noVideos.style.display = 'none';

            const response = await fetch('/api/videos');
            const data = await response.json();

            if (data.success) {
                this.videos = data.videos;
                this.filterAndDisplayVideos();
            } else {
                throw new Error(data.message || 'Failed to load videos');
            }
        } catch (error) {
            console.error('Error loading videos:', error);
            loading.style.display = 'none';
            noVideos.style.display = 'block';
            document.querySelector('#noVideos h3').textContent = 'Error Loading Videos';
            document.querySelector('#noVideos p').textContent = 'Please try refreshing the page';
        }
    }

    // Load platform statistics
    async loadStats() {
        try {
            const response = await fetch('/api/videos');
            const data = await response.json();

            if (data.success) {
                const totalVideos = data.videos.length;
                const totalViews = data.videos.reduce((sum, video) => sum + (video.views || 0), 0);

                // Update hero stats
                const videoCountEl = document.getElementById('heroVideoCount');
                const totalViewsEl = document.getElementById('heroTotalViews');

                if (videoCountEl) {
                    this.animateNumber(videoCountEl, totalVideos);
                }

                if (totalViewsEl) {
                    this.animateNumber(totalViewsEl, totalViews);
                }
            }
        } catch (error) {
            console.error('Error loading stats:', error);
        }
    }

    // Animate number counting
    animateNumber(element, target) {
        const duration = 2000;
        const start = 0;
        const increment = target / (duration / 16);
        let current = start;

        const timer = setInterval(() => {
            current += increment;
            if (current >= target) {
                current = target;
                clearInterval(timer);
            }
            element.textContent = Math.floor(current).toLocaleString();
        }, 16);
    }

    // Filter and display videos
    filterAndDisplayVideos() {
        // Filter videos based on search query
        this.filteredVideos = this.videos.filter(video => {
            if (!this.searchQuery) return true;
            
            const searchFields = [
                video.title,
                video.description,
                ...(video.tags || [])
            ].join(' ').toLowerCase();
            
            return searchFields.includes(this.searchQuery);
        });

        // Sort videos
        this.sortVideos();

        // Reset pagination
        this.currentPage = 1;

        // Display videos
        this.displayVideos();
    }

    // Sort videos based on current sort option
    sortVideos() {
        switch (this.currentSort) {
            case 'newest':
                this.filteredVideos.sort((a, b) => new Date(b.uploadDate) - new Date(a.uploadDate));
                break;
            case 'oldest':
                this.filteredVideos.sort((a, b) => new Date(a.uploadDate) - new Date(b.uploadDate));
                break;
            case 'popular':
                this.filteredVideos.sort((a, b) => (b.views || 0) - (a.views || 0));
                break;
            case 'title':
                this.filteredVideos.sort((a, b) => a.title.localeCompare(b.title));
                break;
        }
    }

    // Display videos in the grid
    displayVideos() {
        const loading = document.getElementById('galleryLoading');
        const videosGrid = document.getElementById('videosGrid');
        const noVideos = document.getElementById('noVideos');
        const loadMoreContainer = document.querySelector('.load-more-container');

        loading.style.display = 'none';

        if (this.filteredVideos.length === 0) {
            videosGrid.style.display = 'none';
            noVideos.style.display = 'block';
            loadMoreContainer.style.display = 'none';
            return;
        }

        // Calculate videos to show
        const videosToShow = this.filteredVideos.slice(0, this.currentPage * this.videosPerPage);
        
        // Render videos
        videosGrid.innerHTML = videosToShow.map(video => this.renderVideoCard(video)).join('');
        videosGrid.style.display = 'grid';
        noVideos.style.display = 'none';

        // Show/hide load more button
        if (videosToShow.length < this.filteredVideos.length) {
            loadMoreContainer.style.display = 'block';
        } else {
            loadMoreContainer.style.display = 'none';
        }

        // Bind video card events
        this.bindVideoCardEvents();
    }

    // Render individual video card
    renderVideoCard(video) {
        const uploadDate = new Date(video.uploadDate).toLocaleDateString();
        const fileSize = this.formatFileSize(video.size);
        const duration = video.duration ? this.formatDuration(video.duration) : 'Unknown';
        const views = video.views || 0;
        const tags = video.tags || [];

        return `
            <div class="video-card" data-video-id="${video.id}">
                <div class="video-thumbnail">
                    <i class="fas fa-play"></i>
                    <div class="play-overlay">
                        <i class="fas fa-play"></i>
                    </div>
                </div>
                <div class="video-info">
                    <h3 class="video-title">${this.escapeHtml(video.title)}</h3>
                    <div class="video-meta">
                        <span><i class="fas fa-calendar"></i> ${uploadDate}</span>
                        <span><i class="fas fa-eye"></i> ${views.toLocaleString()}</span>
                        <span><i class="fas fa-clock"></i> ${duration}</span>
                    </div>
                    ${video.description ? `<div class="video-description">${this.escapeHtml(video.description)}</div>` : ''}
                    ${tags.length > 0 ? `
                        <div class="video-tags">
                            ${tags.slice(0, 3).map(tag => `<span class="video-tag">${this.escapeHtml(tag)}</span>`).join('')}
                            ${tags.length > 3 ? `<span class="video-tag">+${tags.length - 3} more</span>` : ''}
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    }

    // Bind events to video cards
    bindVideoCardEvents() {
        document.querySelectorAll('.video-card').forEach(card => {
            card.addEventListener('click', () => {
                const videoId = card.dataset.videoId;
                this.openVideoModal(videoId);
            });
        });
    }

    // Switch between grid and list view
    switchView(view) {
        this.currentView = view;
        
        // Update view buttons
        document.querySelectorAll('.view-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-view="${view}"]`).classList.add('active');

        // Update grid class
        const videosGrid = document.getElementById('videosGrid');
        if (view === 'list') {
            videosGrid.classList.add('list-view');
        } else {
            videosGrid.classList.remove('list-view');
        }
    }

    // Load more videos
    loadMoreVideos() {
        this.currentPage++;
        this.displayVideos();
    }

    // Open video modal
    async openVideoModal(videoId) {
        try {
            // Get video details
            const response = await fetch(`/api/videos/${videoId}`);
            const data = await response.json();

            if (!data.success) {
                throw new Error(data.message || 'Failed to load video');
            }

            const video = data.video;
            
            // Update modal content
            document.getElementById('modalVideoTitle').textContent = video.title;
            document.getElementById('modalVideoDate').textContent = `Uploaded: ${new Date(video.uploadDate).toLocaleDateString()}`;
            document.getElementById('modalVideoViews').textContent = `Views: ${(video.views || 0).toLocaleString()}`;
            document.getElementById('modalVideoSize').textContent = `Size: ${this.formatFileSize(video.size)}`;
            
            const descriptionEl = document.getElementById('modalVideoDescription');
            if (video.description) {
                descriptionEl.textContent = video.description;
                descriptionEl.style.display = 'block';
            } else {
                descriptionEl.style.display = 'none';
            }

            const tagsEl = document.getElementById('modalVideoTags');
            if (video.tags && video.tags.length > 0) {
                tagsEl.innerHTML = video.tags.map(tag => 
                    `<span class="video-tag">${this.escapeHtml(tag)}</span>`
                ).join('');
                tagsEl.style.display = 'flex';
            } else {
                tagsEl.style.display = 'none';
            }

            // Set video source
            const modalVideo = document.getElementById('modalVideo');
            modalVideo.src = `/uploads/videos/${video.filename}`;
            modalVideo.load();

            // Show modal
            document.getElementById('videoModal').style.display = 'flex';
            document.body.style.overflow = 'hidden';

        } catch (error) {
            console.error('Error opening video modal:', error);
            alert('Failed to load video. Please try again.');
        }
    }

    // Close video modal
    closeVideoModal() {
        const modal = document.getElementById('videoModal');
        const video = document.getElementById('modalVideo');
        
        modal.style.display = 'none';
        document.body.style.overflow = 'auto';
        
        // Pause and reset video
        video.pause();
        video.currentTime = 0;
        video.src = '';
    }

    // Utility functions
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    formatDuration(seconds) {
        if (!seconds || seconds === 0) return 'Unknown';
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
}

// Smooth scroll for navigation links
function smoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                const headerHeight = document.querySelector('.header').offsetHeight;
                const targetPosition = target.offsetTop - headerHeight - 20;
                
                window.scrollTo({
                    top: targetPosition,
                    behavior: 'smooth'
                });
            }
        });
    });
}

// Header scroll effect
function initHeaderScroll() {
    const header = document.querySelector('.header');
    let lastScrollTop = 0;

    window.addEventListener('scroll', () => {
        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
        
        if (scrollTop > 100) {
            header.style.background = 'rgba(255, 255, 255, 0.98)';
            header.style.boxShadow = '0 2px 20px rgba(0, 0, 0, 0.15)';
        } else {
            header.style.background = 'rgba(255, 255, 255, 0.95)';
            header.style.boxShadow = '0 2px 20px rgba(0, 0, 0, 0.1)';
        }

        lastScrollTop = scrollTop;
    });
}

// Intersection Observer for animations
function initScrollAnimations() {
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
            }
        });
    }, observerOptions);

    // Observe elements that should animate on scroll
    document.querySelectorAll('.video-card, .feature, .stat').forEach(el => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(30px)';
        el.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
        observer.observe(el);
    });
}

// Initialize everything when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    // Initialize video gallery
    new VideoGallery();
    
    // Initialize other features
    smoothScroll();
    initHeaderScroll();
    
    // Initialize scroll animations after a short delay
    setTimeout(initScrollAnimations, 500);
    
    // Add loading class removal after page load
    window.addEventListener('load', () => {
        document.body.classList.add('loaded');
    });
});

// Handle page visibility change (pause videos when tab is not active)
document.addEventListener('visibilitychange', () => {
    const video = document.getElementById('modalVideo');
    if (document.hidden && video && !video.paused) {
        video.pause();
    }
});

// Handle window resize
window.addEventListener('resize', () => {
    // Debounce resize events
    clearTimeout(window.resizeTimeout);
    window.resizeTimeout = setTimeout(() => {
        // Handle any resize-specific logic here
        console.log('Window resized');
    }, 250);
});
