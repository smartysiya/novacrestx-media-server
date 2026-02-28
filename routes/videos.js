const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const router = express.Router();

// Import middleware
const { requireAuth } = require('../middleware/auth');
const { generateThumbnail, getVideoMetadata } = require('../utils/videoUtils');

// Configure multer for video uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadPath = process.env.UPLOAD_PATH || './uploads/videos';
        if (!fs.existsSync(uploadPath)) {
            fs.mkdirSync(uploadPath, { recursive: true });
        }
        cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
        const uniqueId = uuidv4();
        const extension = path.extname(file.originalname);
        const filename = `${uniqueId}${extension}`;
        cb(null, filename);
    }
});

const fileFilter = (req, file, cb) => {
    // Allow video files
    const allowedMimes = [
        'video/mp4',
        'video/mpeg',
        'video/quicktime',
        'video/x-msvideo', // .avi
        'video/x-ms-wmv',  // .wmv
        'video/webm',
        'video/ogg'
    ];
    
    if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Invalid file type. Only video files are allowed.'), false);
    }
};

const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: parseInt(process.env.MAX_FILE_SIZE) || 500 * 1024 * 1024 // 500MB default
    }
});

// Load videos database
const getVideosDb = () => {
    const dbPath = process.env.DB_PATH || './data/videos.json';
    if (!fs.existsSync(dbPath)) {
        fs.writeFileSync(dbPath, JSON.stringify([], null, 2));
    }
    return JSON.parse(fs.readFileSync(dbPath, 'utf8'));
};

// Save videos database
const saveVideosDb = (videos) => {
    const dbPath = process.env.DB_PATH || './data/videos.json';
    fs.writeFileSync(dbPath, JSON.stringify(videos, null, 2));
};

// Get all videos (public endpoint)
router.get('/', (req, res) => {
    try {
        const videos = getVideosDb();
        
        // Filter out sensitive information for public access
        const publicVideos = videos.map(video => ({
            id: video.id,
            title: video.title,
            description: video.description,
            filename: video.filename,
            thumbnail: video.thumbnail,
            duration: video.duration,
            size: video.size,
            uploadDate: video.uploadDate,
            views: video.views || 0,
            tags: video.tags || []
        }));
        
        res.json({
            success: true,
            videos: publicVideos,
            total: publicVideos.length
        });
    } catch (error) {
        console.error('Error fetching videos:', error);
        res.status(500).json({
            error: 'Failed to fetch videos',
            message: 'Could not retrieve video list'
        });
    }
});

// Get single video details
router.get('/:id', (req, res) => {
    try {
        const videos = getVideosDb();
        const video = videos.find(v => v.id === req.params.id);
        
        if (!video) {
            return res.status(404).json({
                error: 'Video not found',
                message: 'The requested video does not exist'
            });
        }
        
        // Increment view count
        video.views = (video.views || 0) + 1;
        saveVideosDb(videos);
        
        res.json({
            success: true,
            video: {
                id: video.id,
                title: video.title,
                description: video.description,
                filename: video.filename,
                thumbnail: video.thumbnail,
                duration: video.duration,
                size: video.size,
                uploadDate: video.uploadDate,
                views: video.views,
                tags: video.tags || []
            }
        });
    } catch (error) {
        console.error('Error fetching video:', error);
        res.status(500).json({
            error: 'Failed to fetch video',
            message: 'Could not retrieve video details'
        });
    }
});

// Upload video (admin only)
router.post('/upload', requireAuth, upload.single('video'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                error: 'No file uploaded',
                message: 'Please select a video file to upload'
            });
        }
        
        const { title, description, tags } = req.body;
        
        if (!title) {
            // Clean up uploaded file if title is missing
            fs.unlinkSync(req.file.path);
            return res.status(400).json({
                error: 'Title required',
                message: 'Video title is required'
            });
        }
        
        const videoId = uuidv4();
        const videoPath = req.file.path;
        
        // Get video metadata
        let metadata = {};
        try {
            metadata = await getVideoMetadata(videoPath);
        } catch (metaError) {
            console.warn('Could not extract video metadata:', metaError.message);
        }
        
        // Generate thumbnail
        let thumbnailPath = null;
        try {
            thumbnailPath = await generateThumbnail(videoPath, videoId);
        } catch (thumbError) {
            console.warn('Could not generate thumbnail:', thumbError.message);
        }
        
        // Create video record
        const videoRecord = {
            id: videoId,
            title: title.trim(),
            description: description?.trim() || '',
            filename: req.file.filename,
            originalName: req.file.originalname,
            mimetype: req.file.mimetype,
            size: req.file.size,
            path: videoPath,
            thumbnail: thumbnailPath,
            duration: metadata.duration || null,
            resolution: metadata.resolution || null,
            bitrate: metadata.bitrate || null,
            uploadDate: new Date().toISOString(),
            uploadedBy: req.session.username,
            views: 0,
            tags: tags ? tags.split(',').map(tag => tag.trim()).filter(tag => tag) : []
        };
        
        // Save to database
        const videos = getVideosDb();
        videos.push(videoRecord);
        saveVideosDb(videos);
        
        console.log(`Video uploaded successfully: ${title} (${req.file.filename})`);
        
        res.json({
            success: true,
            message: 'Video uploaded successfully',
            video: {
                id: videoRecord.id,
                title: videoRecord.title,
                description: videoRecord.description,
                filename: videoRecord.filename,
                thumbnail: videoRecord.thumbnail,
                duration: videoRecord.duration,
                size: videoRecord.size,
                uploadDate: videoRecord.uploadDate
            }
        });
        
    } catch (error) {
        console.error('Upload error:', error);
        
        // Clean up uploaded file on error
        if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }
        
        res.status(500).json({
            error: 'Upload failed',
            message: 'An error occurred while uploading the video'
        });
    }
});

// Update video metadata (admin only)
router.put('/:id', requireAuth, (req, res) => {
    try {
        const { title, description, tags } = req.body;
        const videos = getVideosDb();
        const videoIndex = videos.findIndex(v => v.id === req.params.id);
        
        if (videoIndex === -1) {
            return res.status(404).json({
                error: 'Video not found',
                message: 'The requested video does not exist'
            });
        }
        
        // Update video record
        if (title) videos[videoIndex].title = title.trim();
        if (description !== undefined) videos[videoIndex].description = description.trim();
        if (tags !== undefined) {
            videos[videoIndex].tags = tags.split(',').map(tag => tag.trim()).filter(tag => tag);
        }
        videos[videoIndex].lastModified = new Date().toISOString();
        videos[videoIndex].modifiedBy = req.session.username;
        
        saveVideosDb(videos);
        
        res.json({
            success: true,
            message: 'Video updated successfully',
            video: videos[videoIndex]
        });
        
    } catch (error) {
        console.error('Update error:', error);
        res.status(500).json({
            error: 'Update failed',
            message: 'Could not update video'
        });
    }
});

// Delete video (admin only)
router.delete('/:id', requireAuth, (req, res) => {
    try {
        const videos = getVideosDb();
        const videoIndex = videos.findIndex(v => v.id === req.params.id);
        
        if (videoIndex === -1) {
            return res.status(404).json({
                error: 'Video not found',
                message: 'The requested video does not exist'
            });
        }
        
        const video = videos[videoIndex];
        
        // Delete video file
        if (fs.existsSync(video.path)) {
            fs.unlinkSync(video.path);
        }
        
        // Delete thumbnail
        if (video.thumbnail && fs.existsSync(video.thumbnail)) {
            fs.unlinkSync(video.thumbnail);
        }
        
        // Remove from database
        videos.splice(videoIndex, 1);
        saveVideosDb(videos);
        
        console.log(`Video deleted: ${video.title} (${video.filename})`);
        
        res.json({
            success: true,
            message: 'Video deleted successfully'
        });
        
    } catch (error) {
        console.error('Delete error:', error);
        res.status(500).json({
            error: 'Delete failed',
            message: 'Could not delete video'
        });
    }
});

// Get upload statistics (admin only)
router.get('/admin/stats', requireAuth, (req, res) => {
    try {
        const videos = getVideosDb();
        
        const stats = {
            totalVideos: videos.length,
            totalSize: videos.reduce((sum, video) => sum + (video.size || 0), 0),
            totalViews: videos.reduce((sum, video) => sum + (video.views || 0), 0),
            averageSize: videos.length > 0 ? videos.reduce((sum, video) => sum + (video.size || 0), 0) / videos.length : 0,
            recentUploads: videos
                .sort((a, b) => new Date(b.uploadDate) - new Date(a.uploadDate))
                .slice(0, 5),
            popularVideos: videos
                .sort((a, b) => (b.views || 0) - (a.views || 0))
                .slice(0, 5)
        };
        
        res.json({
            success: true,
            stats
        });
        
    } catch (error) {
        console.error('Stats error:', error);
        res.status(500).json({
            error: 'Failed to fetch statistics',
            message: 'Could not retrieve upload statistics'
        });
    }
});

module.exports = router;
