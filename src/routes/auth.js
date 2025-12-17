const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const Joi = require('joi');
const { User, Profile } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const logger = require('../utils/logger');

const router = express.Router();

// Validation schemas
const registerSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
  full_name: Joi.string().optional(),
  instrument: Joi.string().optional()
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required()
});

const refreshTokenSchema = Joi.object({
  refresh_token: Joi.string().required()
});

const logoutSchema = Joi.object({
  refresh_token: Joi.string().required()
});

// Helper functions
const hashPassword = async (password) => {
  const saltRounds = 10;
  return await bcrypt.hash(password, saltRounds);
};

const verifyPassword = async (password, hashedPassword) => {
  return await bcrypt.compare(password, hashedPassword);
};

const createAccessToken = (user) => {
  return jwt.sign(
    { 
      sub: user.email, 
      user_id: user.id 
    },
    process.env.SECRET_KEY,
    { 
      expiresIn: `${process.env.ACCESS_TOKEN_EXPIRE_MINUTES || 30}m` 
    }
  );
};

const createRefreshToken = (user) => {
  return jwt.sign(
    { 
      sub: user.email, 
      user_id: user.id,
      type: 'refresh'
    },
    process.env.SECRET_KEY,
    { 
      expiresIn: `${process.env.REFRESH_TOKEN_EXPIRE_DAYS || 7}d` 
    }
  );
};

const generateUniqueUsername = async (baseUsername, Profile) => {
  let username = baseUsername;
  let counter = 1;
  
  while (true) {
    const existing = await Profile.findOne({ where: { username } });
    if (!existing) break;
    username = `${baseUsername}${counter}`;
    counter++;
  }
  
  return username;
};

// Routes

/**
 * @swagger
 * /api/v1/auth/register:
 *   post:
 *     summary: Register new user
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 description: User email address (must be unique)
 *               password:
 *                 type: string
 *                 minLength: 6
 *                 description: User password (minimum 6 characters)
 *               full_name:
 *                 type: string
 *                 description: User's full name
 *               instrument:
 *                 type: string
 *                 description: Primary instrument user plays
 *     responses:
 *       201:
 *         description: User successfully registered
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 access_token:
 *                   type: string
 *                   description: JWT access token for API authentication (expires in 30 minutes)
 *                 refresh_token:
 *                   type: string
 *                   description: JWT refresh token for obtaining new access tokens (expires in 7 days)
 *                 token_type:
 *                   type: string
 *                   enum: [bearer]
 *                   description: Token type, always 'bearer'
 *       400:
 *         description: Bad Request - Email already registered or invalid data
 *       422:
 *         description: Validation Error - Invalid input data
 */
router.post('/register', async (req, res) => {
  try {
    const { error, value } = registerSchema.validate(req.body);
    if (error) {
      return res.status(422).json({
        error: {
          message: 'Validation failed',
          details: error.details.map(d => d.message)
        }
      });
    }

    const { email, password, full_name, instrument } = value;

    // Check if user already exists
    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      return res.status(400).json({
        error: {
          message: 'Email already registered',
          code: 'EMAIL_EXISTS'
        }
      });
    }

    // Create new user
    const hashedPassword = await hashPassword(password);
    const user = await User.create({
      email,
      hashed_password: hashedPassword,
      full_name,
      instrument
    });

    // Create profile for the user
    const baseUsername = email.split('@')[0];
    const username = await generateUniqueUsername(baseUsername, Profile);
    
    await Profile.create({
      user_id: user.id,
      username
    });

    // Create tokens
    const access_token = createAccessToken(user);
    const refresh_token = createRefreshToken(user);

    logger.info(`New user registered: ${email}`);

    res.status(201).json({
      access_token,
      refresh_token,
      token_type: 'bearer'
    });

  } catch (error) {
    logger.error('Registration error:', error);
    res.status(400).json({
      error: {
        message: 'Registration failed',
        code: 'REGISTRATION_ERROR'
      }
    });
  }
});

/**
 * @swagger
 * /api/v1/auth/login:
 *   post:
 *     summary: Authenticate user
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 description: User email address
 *               password:
 *                 type: string
 *                 description: User password
 *     responses:
 *       200:
 *         description: Authentication successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 access_token:
 *                   type: string
 *                 refresh_token:
 *                   type: string
 *                 token_type:
 *                   type: string
 *                   enum: [bearer]
 *       401:
 *         description: Unauthorized - Invalid credentials
 *       422:
 *         description: Validation Error - Invalid input data
 */
router.post('/login', async (req, res) => {
  try {
    const { error, value } = loginSchema.validate(req.body);
    if (error) {
      return res.status(422).json({
        error: {
          message: 'Validation failed',
          details: error.details.map(d => d.message)
        }
      });
    }

    const { email, password } = value;

    // Find user
    const user = await User.findOne({ where: { email } });
    if (!user) {
      return res.status(401).json({
        error: {
          message: 'Incorrect email or password',
          code: 'INVALID_CREDENTIALS'
        }
      });
    }

    // Verify password
    const isPasswordValid = await verifyPassword(password, user.hashed_password);
    if (!isPasswordValid) {
      return res.status(401).json({
        error: {
          message: 'Incorrect email or password',
          code: 'INVALID_CREDENTIALS'
        }
      });
    }

    if (!user.is_active) {
      return res.status(400).json({
        error: {
          message: 'Inactive user',
          code: 'USER_INACTIVE'
        }
      });
    }

    // Create tokens
    const access_token = createAccessToken(user);
    const refresh_token = createRefreshToken(user);

    logger.info(`User logged in: ${email}`);

    res.json({
      access_token,
      refresh_token,
      token_type: 'bearer'
    });

  } catch (error) {
    logger.error('Login error:', error);
    res.status(500).json({
      error: {
        message: 'Login failed',
        code: 'LOGIN_ERROR'
      }
    });
  }
});

/**
 * @swagger
 * /api/v1/auth/refresh:
 *   post:
 *     summary: Refresh access token
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - refresh_token
 *             properties:
 *               refresh_token:
 *                 type: string
 *                 description: Valid refresh token to obtain new access token
 *     responses:
 *       200:
 *         description: Tokens successfully refreshed
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 access_token:
 *                   type: string
 *                 refresh_token:
 *                   type: string
 *                 token_type:
 *                   type: string
 *                   enum: [bearer]
 *       401:
 *         description: Unauthorized - Invalid or expired refresh token
 *       422:
 *         description: Validation Error - Invalid input data
 */
router.post('/refresh', async (req, res) => {
  try {
    const { error, value } = refreshTokenSchema.validate(req.body);
    if (error) {
      return res.status(422).json({
        error: {
          message: 'Validation failed',
          details: error.details.map(d => d.message)
        }
      });
    }

    const { refresh_token } = value;

    try {
      const decoded = jwt.verify(refresh_token, process.env.SECRET_KEY);
      
      if (decoded.type !== 'refresh') {
        return res.status(401).json({
          error: {
            message: 'Invalid refresh token',
            code: 'INVALID_TOKEN_TYPE'
          }
        });
      }

      // Find user
      const user = await User.findByPk(decoded.user_id);
      if (!user || !user.is_active) {
        return res.status(401).json({
          error: {
            message: 'User not found or inactive',
            code: 'USER_INVALID'
          }
        });
      }

      // Create new tokens
      const new_access_token = createAccessToken(user);
      const new_refresh_token = createRefreshToken(user);

      res.json({
        access_token: new_access_token,
        refresh_token: new_refresh_token,
        token_type: 'bearer'
      });

    } catch (jwtError) {
      return res.status(401).json({
        error: {
          message: 'Invalid refresh token',
          code: 'TOKEN_INVALID'
        }
      });
    }

  } catch (error) {
    logger.error('Token refresh error:', error);
    res.status(500).json({
      error: {
        message: 'Token refresh failed',
        code: 'REFRESH_ERROR'
      }
    });
  }
});

/**
 * @swagger
 * /api/v1/auth/logout:
 *   post:
 *     summary: Logout user
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - refresh_token
 *             properties:
 *               refresh_token:
 *                 type: string
 *                 description: Refresh token to invalidate
 *     responses:
 *       200:
 *         description: Successfully logged out
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: "Successfully logged out"
 *       422:
 *         description: Validation Error - Invalid input data
 */
router.post('/logout', (req, res) => {
  const { error } = logoutSchema.validate(req.body);
  if (error) {
    return res.status(422).json({
      error: {
        message: 'Validation failed',
        details: error.details.map(d => d.message)
      }
    });
  }

  // In a real implementation, you might want to blacklist the refresh token
  // For now, we'll just return a success message
  // The client should discard the tokens
  res.json({ message: 'Successfully logged out' });
});

/**
 * @swagger
 * /api/v1/auth/me:
 *   get:
 *     summary: Get current user profile
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User profile retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                   description: Unique user identifier (UUID)
 *                 email:
 *                   type: string
 *                   description: User email address
 *                 full_name:
 *                   type: string
 *                   description: User's full name
 *                 instrument:
 *                   type: string
 *                   description: Primary instrument user plays
 *                 is_active:
 *                   type: boolean
 *                   description: Whether the user account is active
 *       401:
 *         description: Unauthorized - Invalid or missing authentication token
 */
router.get('/me', authenticateToken, (req, res) => {
  const user = req.user;
  res.json({
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    instrument: user.instrument,
    is_active: user.is_active
  });
});

module.exports = router;