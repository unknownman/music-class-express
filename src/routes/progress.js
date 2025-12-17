const express = require('express');
const Joi = require('joi');
const { Lesson, UserProgress, Milestone } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const { Profile } = require('../models');
const logger = require('../utils/logger');
const { Op } = require('sequelize');

const router = express.Router();

// Validation schemas
const practiceDataSchema = Joi.object({
  speed_achieved: Joi.number().min(0).max(2).required(),
  accuracy: Joi.number().min(0).max(1).required()
});

const testDataSchema = Joi.object({
  pitch_accuracy: Joi.number().min(0).max(1).required(),
  rhythm_accuracy: Joi.number().min(0).max(1).required(),
  played_speed: Joi.number().min(0).max(2).required()
});

/**
 * @swagger
 * /api/v1/lessons/{lesson_id}/practice:
 *   post:
 *     summary: Record practice session progress
 *     tags: [Progress Tracking]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: lesson_id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - speed_achieved
 *               - accuracy
 *             properties:
 *               speed_achieved:
 *                 type: number
 *                 minimum: 0
 *                 maximum: 2
 *                 description: Speed achieved as a fraction of target tempo (1.0 = 100% tempo)
 *               accuracy:
 *                 type: number
 *                 minimum: 0
 *                 maximum: 1
 *                 description: Accuracy score as a decimal (0.0-1.0, where 1.0 = 100%)
 *     responses:
 *       200:
 *         description: Practice progress successfully recorded
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 can_enter_test_mode:
 *                   type: boolean
 *                   description: Whether user has met requirements to attempt test mode (≥70% speed AND ≥80% accuracy)
 *       404:
 *         description: Lesson not found
 *       422:
 *         description: Validation Error - Invalid input data
 */
router.post('/lessons/:lesson_id/practice', authenticateToken, async (req, res) => {
  try {
    const { error, value } = practiceDataSchema.validate(req.body);
    if (error) {
      return res.status(422).json({
        error: {
          message: 'Validation failed',
          details: error.details.map(d => d.message)
        }
      });
    }

    const { lesson_id } = req.params;
    const { speed_achieved, accuracy } = value;
    const userId = req.userId;

    // Check if lesson exists
    const lesson = await Lesson.findByPk(lesson_id);
    if (!lesson) {
      return res.status(404).json({
        error: {
          message: 'Lesson not found',
          code: 'LESSON_NOT_FOUND'
        }
      });
    }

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

    // Find or create user progress
    let userProgress = await UserProgress.findOne({
      where: {
        user_id: profile.id,
        lesson_id
      }
    });

    if (!userProgress) {
      userProgress = await UserProgress.create({
        user_id: profile.id,
        lesson_id,
        max_speed_achieved: Math.round(speed_achieved * 100),
        highest_accuracy: Math.round(accuracy * 100)
      });
    } else {
      // Update if better performance
      const newSpeed = Math.round(speed_achieved * 100);
      const newAccuracy = Math.round(accuracy * 100);

      if (newSpeed > userProgress.max_speed_achieved) {
        userProgress.max_speed_achieved = newSpeed;
      }
      if (newAccuracy > userProgress.highest_accuracy) {
        userProgress.highest_accuracy = newAccuracy;
      }

      await userProgress.save();
    }

    const canEnterTestMode = (
      userProgress.max_speed_achieved >= 70 && 
      userProgress.highest_accuracy >= 80
    );

    res.json({
      can_enter_test_mode: canEnterTestMode
    });

  } catch (error) {
    logger.error('Error recording practice progress:', error);
    res.status(500).json({
      error: {
        message: 'Failed to record practice progress',
        code: 'PRACTICE_PROGRESS_ERROR'
      }
    });
  }
});

/**
 * @swagger
 * /api/v1/lessons/{lesson_id}/test:
 *   post:
 *     summary: Submit test mode results
 *     tags: [Progress Tracking]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: lesson_id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - pitch_accuracy
 *               - rhythm_accuracy
 *               - played_speed
 *             properties:
 *               pitch_accuracy:
 *                 type: number
 *                 minimum: 0
 *                 maximum: 1
 *                 description: Pitch accuracy as a decimal (0.0-1.0)
 *               rhythm_accuracy:
 *                 type: number
 *                 minimum: 0
 *                 maximum: 1
 *                 description: Rhythm accuracy as a decimal (0.0-1.0)
 *               played_speed:
 *                 type: number
 *                 minimum: 0
 *                 maximum: 2
 *                 description: Speed during test as a fraction of target tempo (1.0 = 100% tempo)
 *     responses:
 *       200:
 *         description: Test results processed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 passed:
 *                   type: boolean
 *                   description: Whether the user passed the test (≥90% overall accuracy AND 100% tempo)
 *                 new_milestone_unlocked:
 *                   type: boolean
 *                   description: Whether completing this test unlocked the next milestone in the course
 *       400:
 *         description: No practice progress found - complete practice mode first
 *       403:
 *         description: Insufficient practice progress to attempt test mode
 *       404:
 *         description: Lesson not found
 *       422:
 *         description: Validation Error - Invalid input data
 */
router.post('/lessons/:lesson_id/test', authenticateToken, async (req, res) => {
  try {
    const { error, value } = testDataSchema.validate(req.body);
    if (error) {
      return res.status(422).json({
        error: {
          message: 'Validation failed',
          details: error.details.map(d => d.message)
        }
      });
    }

    const { lesson_id } = req.params;
    const { pitch_accuracy, rhythm_accuracy, played_speed } = value;
    const userId = req.userId;

    // Check if lesson exists
    const lesson = await Lesson.findByPk(lesson_id);
    if (!lesson) {
      return res.status(404).json({
        error: {
          message: 'Lesson not found',
          code: 'LESSON_NOT_FOUND'
        }
      });
    }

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

    // Find existing user progress
    const userProgress = await UserProgress.findOne({
      where: {
        user_id: profile.id,
        lesson_id
      }
    });

    if (!userProgress) {
      return res.status(400).json({
        error: {
          message: 'No practice progress found for this lesson. Complete practice mode first.',
          code: 'NO_PRACTICE_PROGRESS'
        }
      });
    }

    // Check if user can enter test mode
    if (!(userProgress.max_speed_achieved >= 70 && userProgress.highest_accuracy >= 80)) {
      return res.status(403).json({
        error: {
          message: 'Insufficient practice progress to attempt test mode.',
          code: 'INSUFFICIENT_PRACTICE_PROGRESS'
        }
      });
    }

    // Calculate overall accuracy
    const overallAccuracy = (pitch_accuracy + rhythm_accuracy) / 2;

    let passed = false;
    let newMilestoneUnlocked = false;

    // Check if user passed the test
    if (played_speed === 1.0 && overallAccuracy > 0.90) {
      passed = true;
      userProgress.is_passed = true;
      await userProgress.save();

      // Check if new milestone is unlocked
      const milestone = await Milestone.findByPk(lesson.milestone_id);
      if (milestone) {
        // Get all lessons in this milestone
        const lessonsInMilestone = await Lesson.findAll({
          where: { milestone_id: milestone.id }
        });
        
        // Check if all lessons in milestone are passed
        let allLessonsPassedInMilestone = true;
        for (const l of lessonsInMilestone) {
          const progressForLesson = await UserProgress.findOne({
            where: {
              user_id: userId,
              lesson_id: l.id,
              is_passed: true
            }
          });
          
          if (!progressForLesson) {
            allLessonsPassedInMilestone = false;
            break;
          }
        }

        // If all lessons passed, check if next milestone exists
        if (allLessonsPassedInMilestone) {
          const nextMilestone = await Milestone.findOne({
            where: {
              course_id: milestone.course_id,
              order_index: milestone.order_index + 1
            }
          });
          
          if (nextMilestone) {
            newMilestoneUnlocked = true;
          }
        }
      }
    }

    res.json({
      passed: passed,
      new_milestone_unlocked: newMilestoneUnlocked
    });

  } catch (error) {
    logger.error('Error recording test result:', error);
    res.status(500).json({
      error: {
        message: 'Failed to record test result',
        code: 'TEST_RESULT_ERROR'
      }
    });
  }
});

module.exports = router;