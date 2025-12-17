const jwt = require('jsonwebtoken');
const { User } = require('../models');
const logger = require('../utils/logger');

const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    console.log('Auth header:', authHeader); // Debug log
    
    const token = authHeader && authHeader.split(' ')[1];
    console.log('Token extracted:', token ? 'present' : 'missing'); // Debug log

    if (!token) {
      return res.status(401).json({
        error: {
          message: 'Access token required',
          code: 'TOKEN_MISSING'
        }
      });
    }

    const decoded = jwt.verify(token, process.env.SECRET_KEY);
    console.log('Token decoded:', decoded.sub); // Debug log
    
    const user = await User.findByPk(decoded.user_id);
    if (!user || !user.is_active) {
      return res.status(401).json({
        error: {
          message: 'Invalid or inactive user',
          code: 'USER_INVALID'
        }
      });
    }

    req.user = user;
    req.userId = decoded.user_id;
    next();
  } catch (error) {
    console.log('Auth error:', error.message); // Debug log
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        error: {
          message: 'Invalid token',
          code: 'TOKEN_INVALID'
        }
      });
    }
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        error: {
          message: 'Token expired',
          code: 'TOKEN_EXPIRED'
        }
      });
    }

    logger.error('Authentication error:', error);
    res.status(500).json({
      error: {
        message: 'Authentication failed',
        code: 'AUTH_ERROR'
      }
    });
  }
};

module.exports = { authenticateToken };