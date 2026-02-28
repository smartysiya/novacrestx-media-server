const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const session = require('express-session');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Import routes
const authRoutes = require('./routes/auth');
const videoRoutes = require('./routes/videos');
const adminRoutes = require('./routes/admin');

// Security middleware
app.use(helmet({
    contentSecurityPolicy: false, // Allow inline scripts for admin panel
}));

app.use(cors({
    origin: process.env.NODE_ENV === 'production' ? false : true,
    credentials: true
}));

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: 'Too many requests from this IP, please try again later.'
});
app.use(limiter);

// Upload rate limiting (stricter)
const uploadLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 5, // limit each IP to 5 uploads per minute
    message: 'Upload rate limit exceeded. Please wait before uploading again.'
});

// Body parsing middleware
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Session configuration
app.use(session({
    secret: process.env.SESSION_SECRET || 'fallback-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: process.env.NODE_ENV === 'production',
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// Static file serving
app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));

// Ensure required directories exist
const requiredDirs = [
    './uploads/videos',
    './uploads/thumbnails', 
    './uploads/temp',
    './data'
];

requiredDirs.forEach(dir => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
        console.log(`Created directory: ${dir}`);
    }
});

// Initialize database files
const initializeDatabase = () => {
    const videosDbPath = process.env.DB_PATH || './data/videos.json';
    const usersDbPath = process.env.USERS_DB_PATH || './data/users.json';
    
    if (!fs.existsSync(videosDbPath)) {
        fs.writeFileSync(videosDbPath, JSON.stringify([], null, 2));
        console.log('Initialized videos database');
    }
    
    if (!fs.existsSync(usersDbPath)) {
        const defaultUsers = [{
            id: 1,
            username: process.env.ADMIN_USERNAME || 'admin',
            password: '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', // password: admin123
            role: 'admin',
            createdAt: new Date().toISOString()
        }];
        fs.writeFileSync(usersDbPath, JSON.stringify(defaultUsers, null, 2));
        console.log('Initialized users database');
    }
};

initializeDatabase();

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/videos', uploadLimiter, videoRoutes);
app.use('/api/admin', adminRoutes);

// Serve main pages
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// API health check
app.get('/api/health', (req, res) => {
    const videosDb = JSON.parse(fs.readFileSync(process.env.DB_PATH || './data/videos.json', 'utf8'));
    res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        videoCount: videosDb.length,
        uptime: process.uptime(),
        memory: process.memoryUsage()
    });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err);
    
    if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
            error: 'File too large',
            message: 'Video file exceeds maximum allowed size'
        });
    }
    
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        return res.status(400).json({
            error: 'Invalid file',
            message: 'Only video files are allowed'
        });
    }
    
    res.status(500).json({
        error: 'Internal server error',
        message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        error: 'Not found',
        message: 'The requested resource was not found'
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 NovaCrestX Video Platform running on port ${PORT}`);
    console.log(`📺 Public Gallery: http://localhost:${PORT}`);
    console.log(`⚙️  Admin Panel: http://localhost:${PORT}/admin`);
    console.log(`🔐 Default Login: ${process.env.ADMIN_USERNAME || 'admin'} / ${process.env.ADMIN_PASSWORD || 'admin123'}`);
    console.log(`📊 Health Check: http://localhost:${PORT}/api/health`);
});

module.exports = app;
