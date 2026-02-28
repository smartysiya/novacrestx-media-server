# NovaCrestX Video Platform

A professional video uploading platform with admin panel, designed to handle 500+ videos efficiently.

## Features

- 🎥 **Video Upload**: Secure admin panel for video uploads
- 📊 **Metadata Management**: Automatic extraction and manual editing
- 🖼️ **Thumbnail Generation**: Auto-generated video thumbnails
- 🔐 **Admin Authentication**: JWT-based secure access
- 📱 **Responsive Design**: Modern, mobile-friendly interface
- 🗂️ **Organized Storage**: Structured file system for scalability
- ⚡ **Performance**: Optimized for 500+ video capacity
- 🎬 **Video Player**: Built-in HTML5 video player with controls

## Quick Start

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Configure Environment**
   - Copy `.env` and update credentials
   - Change default admin password
   - Set JWT secrets

3. **Start Server**
   ```bash
   npm start
   # or for development
   npm run dev
   ```

4. **Access Platform**
   - Public Gallery: `http://localhost:3000`
   - Admin Panel: `http://localhost:3000/admin`
   - Default Login: `admin` / `admin123`

## Project Structure

```
NovaCrestX/
├── server.js              # Main server file
├── routes/                # API routes
├── middleware/            # Custom middleware
├── utils/                 # Utility functions
├── public/               # Static files
├── uploads/              # Video storage
│   ├── videos/          # Original videos
│   ├── thumbnails/      # Generated thumbnails
│   └── temp/            # Temporary files
└── data/                # JSON databases
```

## API Endpoints

- `GET /` - Public video gallery
- `GET /admin` - Admin panel
- `POST /api/auth/login` - Admin login
- `POST /api/videos/upload` - Upload video
- `GET /api/videos` - List all videos
- `DELETE /api/videos/:id` - Delete video

## Configuration

Edit `.env` file to customize:
- Server port
- Admin credentials
- File size limits
- Storage paths
- Security keys

## Security Features

- JWT authentication
- Rate limiting
- File type validation
- Size restrictions
- CORS protection
- Helmet security headers

## Storage Capacity

Designed to efficiently handle 500+ videos with:
- Organized folder structure
- JSON-based metadata storage
- Automatic cleanup utilities
- Performance monitoring

## Support

For issues or questions, check the documentation or create an issue.
