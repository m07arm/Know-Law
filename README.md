# Know Law - Your Smart Legal Assistant

A full-stack web application for legal assistance with user authentication and dashboard.

## Features

- 🏠 **Landing Page** - Modern, responsive design with animated background
- 🔐 **User Authentication** - Sign up and sign in with secure password hashing
- 📊 **Dashboard** - User dashboard with profile and statistics
- 🗄️ **Database** - SQLite database for user management
- 🎨 **Modern UI** - Dark theme with smooth animations
- 📱 **Responsive Design** - Works on mobile, tablet, and desktop

## Tech Stack

- **Frontend**: HTML, CSS, JavaScript
- **Backend**: Node.js, Express.js
- **Database**: SQLite3
- **Authentication**: Express Sessions, bcryptjs
- **Styling**: Custom CSS with animations

## Installation

1. **Install dependencies**:
```bash
npm install
```

2. **Start the server**:
```bash
npm start
```

Or for development:
```bash
npm run dev
```

3. **Open your browser**:
Navigate to `http://localhost:3000`

## Project Structure

```
├── index.html          # Landing page
├── auth.html           # Authentication page (Sign in/Sign up)
├── dashboard.html      # User dashboard
├── server.js           # Express server and API routes
├── styles.css          # Landing page styles
├── auth.css            # Authentication page styles
├── dashboard.css       # Dashboard styles
├── script.js           # Landing page JavaScript
├── auth.js             # Authentication JavaScript
├── dashboard.js        # Dashboard JavaScript
├── package.json        # Dependencies
└── database.sqlite     # SQLite database (created automatically)
```

## API Endpoints

### Authentication
- `POST /api/register` - Register a new user
- `POST /api/login` - Login user
- `POST /api/logout` - Logout user
- `GET /api/session` - Check current session

### Dashboard
- `GET /api/dashboard` - Get user dashboard data

## Database Schema

### Users Table
- `id` - Primary key
- `name` - User's full name
- `email` - User's email (unique)
- `password` - Hashed password
- `created_at` - Account creation timestamp

## Usage

1. **Register a new account**:
   - Click "GET STARTED" on the landing page
   - Fill in the registration form
   - Submit to create your account

2. **Sign in**:
   - Go to the authentication page
   - Enter your email and password
   - Click "Sign In"

3. **Access Dashboard**:
   - After successful login/registration, you'll be redirected to the dashboard
   - View your profile and statistics
   - Navigate between different sections

## Security Features

- Password hashing with bcryptjs
- Session-based authentication
- Secure cookies
- Input validation
- SQL injection prevention

## Development

The server runs on port 3000 by default. You can change this by setting the `PORT` environment variable.

## Notes

- The database file (`database.sqlite`) is created automatically on first run
- Sessions are stored in memory (for production, consider using a session store)
- Passwords are hashed using bcrypt with 10 salt rounds

## License

MIT License
