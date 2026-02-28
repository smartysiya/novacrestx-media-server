const jwt = require('jsonwebtoken');

// Middleware to require authentication
const requireAuth = (req, res, next) => {
    // Check session first
    if (req.session && req.session.userId) {
        return next();
    }
    
    // Check JWT token in Authorization header
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.substring(7);
        
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-jwt-secret');
            req.user = decoded;
            return next();
        } catch (error) {
            console.error('JWT verification failed:', error.message);
        }
    }
    
    return res.status(401).json({
        error: 'Authentication required',
        message: 'Please log in to access this resource'
    });
};

// Middleware to require admin role
const requireAdmin = (req, res, next) => {
    requireAuth(req, res, () => {
        const userRole = req.session?.role || req.user?.role;
        
        if (userRole !== 'admin') {
            return res.status(403).json({
                error: 'Admin access required',
                message: 'You do not have permission to access this resource'
            });
        }
        
        next();
    });
};

// Middleware to check if user is authenticated (optional)
const checkAuth = (req, res, next) => {
    if (req.session && req.session.userId) {
        req.isAuthenticated = true;
        req.currentUser = {
            id: req.session.userId,
            username: req.session.username,
            role: req.session.role
        };
    } else {
        // Check JWT token
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.substring(7);
            
            try {
                const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-jwt-secret');
                req.isAuthenticated = true;
                req.currentUser = decoded;
            } catch (error) {
                req.isAuthenticated = false;
            }
        } else {
            req.isAuthenticated = false;
        }
    }
    
    next();
};

module.exports = {
    requireAuth,
    requireAdmin,
    checkAuth
};
