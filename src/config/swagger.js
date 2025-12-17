const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: '🎵 Music Education API',
      version: '1.0.0',
      description: `🎵 A comprehensive music education platform API that helps users learn musical instruments through structured courses and lessons.

## Features
- **🎼 Course Management**: Browse instruments and access structured learning paths
- **📚 Progressive Learning**: Unlock lessons and milestones based on skill development  
- **🎯 Practice & Test Modes**: Track progress with detailed accuracy and tempo metrics
- **📊 Analytics**: Monitor learning progress with detailed practice history
- **🔐 Secure Authentication**: JWT-based auth with refresh tokens

## How it Works
1. **Register/Login** - Create an account and select your instrument
2. **Browse Courses** - Find courses tailored to your instrument and skill level
3. **Follow Learning Path** - Complete lessons in order, unlocking new content as you progress
4. **Practice Mode** - Build skills with real-time feedback on accuracy and tempo
5. **Test Mode** - Validate your learning with comprehensive assessments
6. **Track Progress** - Monitor your improvement over time with detailed analytics

## Authentication
This API uses JWT tokens for authentication. Include the access token in the \`Authorization\` header as a Bearer token for all protected endpoints.

## Rate Limiting
Please implement appropriate rate limiting for production deployment.`,
      contact: {
        name: 'API Support',
        email: 'support@museducation.com',
        url: 'https://github.com/sst/opencode/issues'
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT'
      }
    },
    servers: [
      {
        url: process.env.NODE_ENV === 'production' 
          ? 'https://your-production-api.com' 
          : `http://localhost:${process.env.PORT || 3000}`,
        description: process.env.NODE_ENV === 'production' ? 'Production server' : 'Development server'
      }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'JWT access token obtained from /api/v1/auth/login or /api/v1/auth/register'
        }
      },
      schemas: {
        Error: {
          type: 'object',
          properties: {
            error: {
              type: 'object',
              properties: {
                message: {
                  type: 'string',
                  description: 'Human-readable error message'
                },
                code: {
                  type: 'string',
                  description: 'Machine-readable error code for programmatic handling'
                },
                details: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Additional error details (for validation errors)'
                }
              }
            }
          }
        }
      }
    }
  },
  apis: ['./src/routes/*.js'], // Path to the API docs
};

const specs = swaggerJsdoc(options);

module.exports = {
  swaggerUi,
  specs
};