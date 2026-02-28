const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

// Generate thumbnail from video (simplified version)
const generateThumbnail = (videoPath, videoId) => {
    return new Promise((resolve, reject) => {
        const thumbnailDir = process.env.THUMBNAIL_PATH || './uploads/thumbnails';
        const thumbnailPath = path.join(thumbnailDir, `${videoId}.txt`);
        
        // Ensure thumbnail directory exists
        if (!fs.existsSync(thumbnailDir)) {
            fs.mkdirSync(thumbnailDir, { recursive: true });
        }
        
        // Create placeholder thumbnail (simplified)
        createPlaceholderThumbnail(thumbnailPath)
            .then(() => resolve(thumbnailPath))
            .catch(reject);
    });
};

// Create a simple placeholder thumbnail
const createPlaceholderThumbnail = (thumbnailPath) => {
    return new Promise((resolve, reject) => {
        try {
            // Create a simple SVG placeholder
            const svgContent = `
                <svg width="320" height="180" xmlns="http://www.w3.org/2000/svg">
                    <rect width="100%" height="100%" fill="#2c3e50"/>
                    <text x="50%" y="50%" font-family="Arial, sans-serif" font-size="16" 
                          fill="#ecf0f1" text-anchor="middle" dy=".3em">
                        Video Thumbnail
                    </text>
                    <circle cx="160" cy="90" r="25" fill="#3498db" opacity="0.8"/>
                    <polygon points="150,80 150,100 175,90" fill="#ecf0f1"/>
                </svg>
            `;
            
            // For now, we'll create a simple text file as placeholder
            // In production, you might want to use a proper image library
            const placeholderContent = 'Video thumbnail placeholder';
            fs.writeFileSync(thumbnailPath.replace('.jpg', '.txt'), placeholderContent);
            
            resolve(thumbnailPath.replace('.jpg', '.txt'));
        } catch (error) {
            reject(error);
        }
    });
};

// Get video metadata (simplified version)
const getVideoMetadata = (videoPath) => {
    return new Promise((resolve, reject) => {
        try {
            const stats = fs.statSync(videoPath);
            resolve({
                duration: null,
                size: stats.size,
                bitrate: null,
                format: path.extname(videoPath).substring(1),
                resolution: null,
                fps: null,
                codec: null
            });
        } catch (error) {
            reject(new Error('Failed to get video metadata'));
        }
    });
};

// Format file size for display
const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

// Format duration for display
const formatDuration = (seconds) => {
    if (!seconds || seconds === 0) return 'Unknown';
    
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    
    if (hours > 0) {
        return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    } else {
        return `${minutes}:${secs.toString().padStart(2, '0')}`;
    }
};

// Validate video file
const validateVideoFile = (file) => {
    const allowedExtensions = ['.mp4', '.avi', '.mov', '.wmv', '.flv', '.webm', '.mkv', '.m4v'];
    const allowedMimeTypes = [
        'video/mp4',
        'video/avi',
        'video/quicktime',
        'video/x-msvideo',
        'video/x-ms-wmv',
        'video/x-flv',
        'video/webm',
        'video/x-matroska',
        'video/x-m4v'
    ];
    
    const extension = path.extname(file.originalname).toLowerCase();
    const mimeType = file.mimetype;
    
    return {
        isValid: allowedExtensions.includes(extension) && allowedMimeTypes.includes(mimeType),
        extension: extension,
        mimeType: mimeType
    };
};

// Clean up temporary files
const cleanupTempFiles = (tempDir = './uploads/temp') => {
    try {
        if (!fs.existsSync(tempDir)) return;
        
        const files = fs.readdirSync(tempDir);
        const now = Date.now();
        const maxAge = 24 * 60 * 60 * 1000; // 24 hours
        
        files.forEach(file => {
            const filePath = path.join(tempDir, file);
            const stats = fs.statSync(filePath);
            
            if (now - stats.mtime.getTime() > maxAge) {
                fs.unlinkSync(filePath);
                console.log(`Cleaned up temp file: ${file}`);
            }
        });
    } catch (error) {
        console.error('Error cleaning up temp files:', error);
    }
};

module.exports = {
    generateThumbnail,
    getVideoMetadata,
    formatFileSize,
    formatDuration,
    validateVideoFile,
    cleanupTempFiles
};
