# 🎵 Music Education API - Express.js

A comprehensive music education platform API built with Express.js that helps users learn musical instruments through structured courses and lessons.

## 🚀 Features

- **🎼 Course Management**: Browse instruments and access structured learning paths
- **📚 Progressive Learning**: Unlock lessons and milestones based on skill development  
- **🎯 Practice & Test Modes**: Track progress with detailed accuracy and tempo metrics
- **📊 Analytics**: Monitor learning progress with detailed practice history
- **🔐 Secure Authentication**: JWT-based auth with refresh tokens
- **📖 API Documentation**: Full Swagger/OpenAPI documentation
- **🎯 File Storage**: Integration with Supabase for asset management

## 📋 Requirements

- Node.js 16.0.0 or higher
- PostgreSQL 12 or higher
- npm or yarn
- Supabase account (for file storage - optional)

## 🛠️ Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd music-class-express
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```

   Edit `.env` with your configuration:
   ```env
   # Server Configuration
   NODE_ENV=development
   PORT=3000

   # Database Configuration
   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=music_class
   DB_USER=postgres
   DB_PASSWORD=your_password_here

   # JWT Configuration
   SECRET_KEY=your_super_secret_jwt_key_here_change_in_production
   ACCESS_TOKEN_EXPIRE_MINUTES=30
   REFRESH_TOKEN_EXPIRE_DAYS=7

   # Supabase Configuration (optional)
   SUPABASE_URL=your_supabase_url
   SUPABASE_KEY=your_supabase_anon_key
   SUPABASE_STORAGE_BUCKET=music-content

   # Logging
   LOG_LEVEL=info
   ```

4. **Set up the database**
   ```bash
   # Create database
   createdb music_class

   # Run migrations/seeding (optional)
   npm run db:seed
   ```

5. **Start the server**
   ```bash
   # Development mode
   npm run dev

   # Production mode
   npm start
   ```

## 📚 API Documentation

Once the server is running, you can access:

- **Interactive API Documentation**: http://localhost:3000/api-docs
- **Health Check**: http://localhost:3000/health

## 🏗️ Project Structure

```
music-class-express/
├── src/
│   ├── config/
│   │   ├── database.js          # Database configuration
│   │   └── swagger.js           # API documentation setup
│   ├── middleware/
│   │   └── auth.js              # JWT authentication middleware
│   ├── models/
│   │   └── index.js             # Sequelize models
│   ├── routes/
│   │   ├── auth.js              # Authentication routes
│   │   ├── content.js           # Content management routes
│   │   ├── progress.js          # Progress tracking routes
│   │   └── user.js              # User management routes
│   ├── utils/
│   │   └── logger.js            # Winston logger setup
│   └── server.js                # Main server file
├── logs/                        # Application logs
├── .env.example                 # Environment variables template
├── .gitignore
├── package.json
└── README.md
```

## 🔌 API Endpoints

### Authentication
- `POST /api/v1/auth/register` - Register new user
- `POST /api/v1/auth/login` - User login
- `POST /api/v1/auth/refresh` - Refresh access token
- `POST /api/v1/auth/logout` - User logout
- `GET /api/v1/auth/me` - Get current user profile

### Content Management
- `GET /api/v1/instruments` - List all instruments
- `GET /api/v1/instruments/:instrument_id/courses` - Get courses for instrument
- `GET /api/v1/courses/:course_id/path` - Get detailed course path
- `GET /api/v1/assets/signed-url` - Get signed URL for assets

### Progress Tracking
- `POST /api/v1/lessons/:lesson_id/practice` - Record practice session
- `POST /api/v1/lessons/:lesson_id/test` - Submit test results

### User Management
- `GET /api/v1/user/dashboard` - Get user dashboard
- `GET /api/v1/user/stats/history` - Get practice history

### System
- `GET /health` - Health check endpoint

## 🔐 Authentication

The API uses JWT tokens for authentication:

1. **Register/Login**: Get access and refresh tokens
2. **Access Token**: Include in `Authorization: Bearer <token>` header
3. **Refresh Token**: Use to get new access tokens without re-authentication
4. **Token Expiry**: 
   - Access tokens expire in 30 minutes
   - Refresh tokens expire in 7 days

## 🎯 Learning Flow

1. **User Registration**: Create account with email/password
2. **Instrument Selection**: Choose primary instrument during registration
3. **Course Browse**: View available courses for your instrument
4. **Progressive Learning**: 
   - Start with first unlocked lesson
   - Complete practice mode (≥70% speed + ≥80% accuracy)
   - Pass test mode (≥90% accuracy + 100% tempo)
   - Unlock next lesson/milestone
5. **Progress Tracking**: Monitor practice history and achievements

## 🎮 Practice & Test Modes

### Practice Mode
- **Goal**: Build skills with real-time feedback
- **Requirements**: No prerequisites
- **Metrics**: Speed and accuracy tracking
- **Progress**: Updates best scores automatically

### Test Mode
- **Goal**: Validate learning with comprehensive assessment
- **Requirements**: Complete practice mode with ≥70% speed + ≥80% accuracy
- **Passing Criteria**: ≥90% accuracy + 100% tempo
- **Rewards**: Lesson completion and milestone unlocking

## 🛠️ Development

### Available Scripts

```bash
npm start              # Start production server
npm run dev            # Start development server with nodemon
npm test               # Run tests
npm run lint           # Run ESLint
npm run format          # Format code with Prettier
npm run db:seed        # Seed database with sample data
```

### Database Schema

The application uses PostgreSQL with the following main entities:

- **Users**: User accounts and profiles
- **Instruments**: Musical instruments (guitar, piano, etc.)
- **Courses**: Learning paths for each instrument
- **Milestones**: Major checkpoints within courses
- **Lessons**: Individual learning activities
- **UserProgress**: Track user progress through lessons

## 📝 Error Handling

The API uses consistent error responses:

```json
{
  "error": {
    "message": "Human-readable error message",
    "code": "ERROR_CODE",
    "details": ["Additional error details"]
  }
}
```

### Common Error Codes

- `TOKEN_MISSING` - No authentication token provided
- `TOKEN_INVALID` - Invalid or expired token
- `EMAIL_EXISTS` - User already registered
- `INVALID_CREDENTIALS` - Wrong email/password
- `LESSON_NOT_FOUND` - Lesson does not exist
- `INSUFFICIENT_PRACTICE_PROGRESS` - Cannot attempt test mode

## 🌱 Environment Variables

See `.env.example` for all available environment variables. Key variables include:

- `NODE_ENV`: Set to 'production' for production deployment
- `SECRET_KEY`: Must be set to a secure random string
- `DB_*`: Database connection settings
- `SUPABASE_*`: Optional file storage configuration

## 🐳 Docker Support

Docker support is available (see `docker-compose.yml`):

```bash
docker-compose up -d
```

## 📊 Monitoring & Logging

- **Winston Logger**: Structured logging to files and console
- **Morgan**: HTTP request logging
- **Health Checks**: Endpoint for monitoring service status
- **Error Tracking**: Comprehensive error handling and logging

## 🚀 Production Deployment

1. **Environment Setup**: Set `NODE_ENV=production`
2. **Security**: Use a strong `SECRET_KEY`
3. **Database**: Configure PostgreSQL connection
4. **File Storage**: Set up Supabase or alternative
5. **SSL/TLS**: Enable HTTPS in production
6. **Rate Limiting**: Implement rate limiting middleware
7. **Monitoring**: Set up application monitoring

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📞 Support

For support and questions:
- 📧 Email: support@museducation.com
- 🐛 Issues: [GitHub Issues](https://github.com/sst/opencode/issues)

---

**Made with ❤️ for music education**