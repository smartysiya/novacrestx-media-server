const express = require('express');
const fs = require('fs');
const path = require('path');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');

// Get all videos with admin details
router.get('/videos', requireAuth, (req, res) => {
    try {
        const dbPath = process.env.DB_PATH || './data/videos.json';
        const videos = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
        
        res.json({
            success: true,
            videos: videos,
            total: videos.length
        });
    } catch (error) {
        console.error('Error fetching admin videos:', error);
        res.status(500).json({
            error: 'Failed to fetch videos',
            message: 'Could not retrieve video list'
        });
    }
});

// Get system information
router.get('/system', requireAuth, (req, res) => {
    try {
        const videosDb = JSON.parse(fs.readFileSync(process.env.DB_PATH || './data/videos.json', 'utf8'));
        
        // Calculate storage usage
        const uploadsDir = process.env.UPLOAD_PATH || './uploads/videos';
        const thumbnailsDir = process.env.THUMBNAIL_PATH || './uploads/thumbnails';
        
        let totalVideoSize = 0;
        let totalThumbnailSize = 0;
        
        if (fs.existsSync(uploadsDir)) {
            const videoFiles = fs.readdirSync(uploadsDir);
            videoFiles.forEach(file => {
                const filePath = path.join(uploadsDir, file);
                if (fs.existsSync(filePath)) {
                    totalVideoSize += fs.statSync(filePath).size;
                }
            });
        }
        
        if (fs.existsSync(thumbnailsDir)) {
            const thumbnailFiles = fs.readdirSync(thumbnailsDir);
            thumbnailFiles.forEach(file => {
                const filePath = path.join(thumbnailsDir, file);
                if (fs.existsSync(filePath)) {
                    totalThumbnailSize += fs.statSync(filePath).size;
                }
            });
        }
        
        const systemInfo = {
            videoCount: videosDb.length,
            totalVideoSize: totalVideoSize,
            totalThumbnailSize: totalThumbnailSize,
            totalStorageUsed: totalVideoSize + totalThumbnailSize,
            serverUptime: process.uptime(),
            memoryUsage: process.memoryUsage(),
            nodeVersion: process.version,
            platform: process.platform,
            timestamp: new Date().toISOString()
        };
        
        res.json({
            success: true,
            system: systemInfo
        });
        
    } catch (error) {
        console.error('Error fetching system info:', error);
        res.status(500).json({
            error: 'Failed to fetch system information',
            message: 'Could not retrieve system details'
        });
    }
});

// Clean up orphaned files
router.post('/cleanup', requireAuth, (req, res) => {
    try {
        const videosDb = JSON.parse(fs.readFileSync(process.env.DB_PATH || './data/videos.json', 'utf8'));
        const uploadsDir = process.env.UPLOAD_PATH || './uploads/videos';
        const thumbnailsDir = process.env.THUMBNAIL_PATH || './uploads/thumbnails';
        
        let cleanedFiles = 0;
        let cleanedSize = 0;
        
        // Get list of files that should exist
        const validVideoFiles = videosDb.map(video => path.basename(video.path || video.filename));
        const validThumbnailFiles = videosDb
            .filter(video => video.thumbnail)
            .map(video => path.basename(video.thumbnail));
        
        // Clean up orphaned video files
        if (fs.existsSync(uploadsDir)) {
            const videoFiles = fs.readdirSync(uploadsDir);
            videoFiles.forEach(file => {
                if (!validVideoFiles.includes(file)) {
                    const filePath = path.join(uploadsDir, file);
                    const stats = fs.statSync(filePath);
                    fs.unlinkSync(filePath);
                    cleanedFiles++;
                    cleanedSize += stats.size;
                    console.log(`Cleaned orphaned video file: ${file}`);
                }
            });
        }
        
        // Clean up orphaned thumbnail files
        if (fs.existsSync(thumbnailsDir)) {
            const thumbnailFiles = fs.readdirSync(thumbnailsDir);
            thumbnailFiles.forEach(file => {
                if (!validThumbnailFiles.includes(file)) {
                    const filePath = path.join(thumbnailsDir, file);
                    const stats = fs.statSync(filePath);
                    fs.unlinkSync(filePath);
                    cleanedFiles++;
                    cleanedSize += stats.size;
                    console.log(`Cleaned orphaned thumbnail file: ${file}`);
                }
            });
        }
        
        res.json({
            success: true,
            message: 'Cleanup completed successfully',
            cleanedFiles: cleanedFiles,
            cleanedSize: cleanedSize
        });
        
    } catch (error) {
        console.error('Cleanup error:', error);
        res.status(500).json({
            error: 'Cleanup failed',
            message: 'Could not complete cleanup operation'
        });
    }
});

// Export database backup
router.get('/backup', requireAuth, (req, res) => {
    try {
        const videosDb = JSON.parse(fs.readFileSync(process.env.DB_PATH || './data/videos.json', 'utf8'));
        const usersDb = JSON.parse(fs.readFileSync(process.env.USERS_DB_PATH || './data/users.json', 'utf8'));
        
        const backup = {
            timestamp: new Date().toISOString(),
            version: '1.0.0',
            videos: videosDb,
            users: usersDb.map(user => ({
                id: user.id,
                username: user.username,
                role: user.role,
                createdAt: user.createdAt
            })) // Exclude passwords from backup
        };
        
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', `attachment; filename="novacrestx-backup-${new Date().toISOString().split('T')[0]}.json"`);
        res.json(backup);
        
    } catch (error) {
        console.error('Backup error:', error);
        res.status(500).json({
            error: 'Backup failed',
            message: 'Could not create database backup'
        });
    }
});

// Get activity logs
router.get('/logs', requireAuth, (req, res) => {
    try {
        const videosDb = JSON.parse(fs.readFileSync(process.env.DB_PATH || './data/videos.json', 'utf8'));
        
        // Generate activity log from video data
        const activities = [];
        
        videosDb.forEach(video => {
            activities.push({
                type: 'upload',
                videoId: video.id,
                videoTitle: video.title,
                user: video.uploadedBy,
                timestamp: video.uploadDate,
                details: `Video "${video.title}" uploaded`
            });
            
            if (video.lastModified) {
                activities.push({
                    type: 'update',
                    videoId: video.id,
                    videoTitle: video.title,
                    user: video.modifiedBy,
                    timestamp: video.lastModified,
                    details: `Video "${video.title}" updated`
                });
            }
        });
        
        // Sort by timestamp (newest first)
        activities.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
        
        res.json({
            success: true,
            activities: activities.slice(0, 50), // Return last 50 activities
            total: activities.length
        });
        
    } catch (error) {
        console.error('Logs error:', error);
        res.status(500).json({
            error: 'Failed to fetch logs',
            message: 'Could not retrieve activity logs'
        });
    }
});

module.exports = router;
