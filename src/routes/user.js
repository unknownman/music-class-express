const express = require('express');
const { Lesson, UserProgress, Profile } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const logger = require('../utils/logger');

const router = express.Router();

/**
 * @swagger
 * /api/v1/user/dashboard:
 *   get:
 *     summary: Get user dashboard information
 *     tags: [User Management]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Successfully retrieved dashboard data
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 last_active_lesson:
 *                   type: object
 *                   nullable: true
 *                   properties:
 *                     id:
 *                       type: string
 *                       format: uuid
 *                     title:
 *                       type: string
 *                     difficulty:
 *                       type: string
 *                       nullable: true
 *                     order_index:
 *                       type: integer
 *                     target_tempo_bpm:
 *                       type: integer
 *                       nullable: true
 *                     status:
 *                       type: string
 *                       enum: [ready, passed, locked]
 *                 stats:
 *                   type: object
 *                   properties:
 *                     total_lessons_passed:
 *                       type: integer
 *                       description: Total number of lessons successfully completed
 *       401:
 *         description: Unauthorized - Invalid or missing authentication token
 */
router.get('/user/dashboard', authenticateToken, async (req, res) => {
  try {
    const userId = req.userId;

    // Get user profile first
    const profile = await Profile.findOne({ where: { user_id: userId } });
    if (!profile) {
      return res.status(400).json({
        error: {
          message: 'User profile not found',
          code: 'PROFILE_NOT_FOUND'
        }
      });
    }

    // Get total lessons passed
    const totalLessonsPassed = await UserProgress.count({
      where: {
        user_id: profile.id,
        is_passed: true
      }
    });

    // Get last active lesson (most recently updated UserProgress)
    const lastProgress = await UserProgress.findOne({
      where: { user_id: profile.id },
      order: [['updated_at', 'DESC']],
      include: [{
        model: Lesson,
        as: 'lesson',
        attributes: ['id', 'title', 'difficulty', 'order_index', 'target_tempo_bpm']
      }]
    });

    let lastActiveLesson = null;
    if (lastProgress && lastProgress.Lesson) {
      let status = 'locked';
      if (lastProgress.is_passed) {
        status = 'passed';
      } else if (lastProgress.max_speed_achieved > 0) {
        status = 'ready';
      }

      lastActiveLesson = {
        id: lastProgress.Lesson.id,
        title: lastProgress.Lesson.title,
        difficulty: lastProgress.Lesson.difficulty,
        order_index: lastProgress.Lesson.order_index,
        target_tempo_bpm: lastProgress.Lesson.target_tempo_bpm,
        status: status
      };
    }

    res.json({
      last_active_lesson: lastActiveLesson,
      stats: {
        total_lessons_passed: totalLessonsPassed
      }
    });

  } catch (error) {
    logger.error('Error fetching user dashboard:', error);
    res.status(500).json({
      error: {
        message: 'Failed to fetch dashboard data',
        code: 'DASHBOARD_FETCH_ERROR'
      }
    });
  }
});

/**
 * @swagger
 * /api/v1/user/stats/history:
 *   get:
 *     summary: Get user practice session history
 *     tags: [User Management]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Successfully retrieved practice history
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 sessions:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       date:
 *                         type: string
 *                         format: date
 *                         description: Practice session date in YYYY-MM-DD format
 *                       accuracy:
 *                         type: number
 *                         minimum: 0
 *                         maximum: 1
 *                         description: Session accuracy as decimal (0.0-1.0)
 *                       duration:
 *                         type: integer
 *                         minimum: 0
 *                         description: Session duration in seconds
 *       401:
 *         description: Unauthorized - Invalid or missing authentication token
 */
router.get('/user/stats/history', authenticateToken, async (req, res) => {
  try {
    const userId = req.userId;

  // Get user profile first
  const profile = await Profile.findOne({ where: { user_id: userId } });
    if (!profile) {
      return res.status(400).json({
        error: {
          message: 'User profile not found',
          code: 'PROFILE_NOT_FOUND'
        }
      });
    }

  // Get the last 10 practice sessions ordered by updated_at
  const userProgressRecords = await UserProgress.findAll({
    where: {
      user_id: profile.id,
      max_speed_achieved: { [require('sequelize').Op.gt]: 0 } // Only sessions with actual practice
    },
    include: [{
      model: Lesson,
      as: 'lesson',
      attributes: ['id', 'title']
    }],
    order: [['updated_at', 'DESC']],
    limit: 10
  });

    const sessions = userProgressRecords.map(record => {
      // Convert accuracy from int (0-100) to float (0.0-1.0)
      const accuracyFloat = record.highest_accuracy / 100.0;
      
      // Calculate duration as seconds (example calculation)
      // In a real app, you'd store actual session duration
      const duration = 60 + (record.max_speed_achieved * 2); // Placeholder logic
      
      return {
        date: record.updated_at.toISOString().split('T')[0], // YYYY-MM-DD format
        accuracy: accuracyFloat,
        duration: duration
      };
    });

    res.json({ sessions });

  } catch (error) {
    logger.error('Error fetching user stats history:', error);
    res.status(500).json({
      error: {
        message: 'Failed to fetch stats history',
        code: 'STATS_HISTORY_FETCH_ERROR'
      }
    });
  }
});

module.exports = router;