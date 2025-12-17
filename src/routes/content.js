const express = require('express');
const { Sequelize } = require('sequelize');
const { Op } = require('sequelize');
const Joi = require('joi');
const { Instrument, Course, Lesson, Milestone, UserProgress, User, Profile } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const logger = require('../utils/logger');
const { createClient } = require('@supabase/supabase-js');

const router = express.Router();

// Initialize Supabase Client
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY
);

// Enums
const LessonStatus = {
  LOCKED: 'locked',
  READY: 'ready',
  PASSED: 'passed'
};

const MilestoneStatus = {
  LOCKED: 'locked',
  READY: 'ready',
  COMPLETED: 'completed'
};

// Helper functions
const getCourseProgress = async (courseId, userId) => {
  // Get all milestones for this course
  const milestones = await Milestone.findAll({
    where: { course_id: courseId },
    attributes: ['id']
  });
  
  const milestoneIds = milestones.map(m => m.id);
  
  // Total lessons in course
  const totalLessonsResult = await Lesson.count({
    where: { milestone_id: { [require('sequelize').Op.in]: milestoneIds } }
  });
  
  if (totalLessonsResult === 0) return 0;
  
  // Get passed lesson IDs for user
  const passedProgress = await UserProgress.findAll({
    where: {
      user_id: userId,
      is_passed: true
    },
    attributes: ['lesson_id']
  });
  
  const passedLessonIds = passedProgress.map(p => p.lesson_id);
  
  // Count passed lessons in this course
  const passedLessonsResult = await Lesson.count({
    where: {
      id: { [require('sequelize').Op.in]: passedLessonIds },
      milestone_id: { [require('sequelize').Op.in]: milestoneIds }
    }
  });
  
  return Math.round((passedLessonsResult / totalLessonsResult) * 100);
};

const getLessonStatus = (lesson, userProgress, isLocked) => {
  if (isLocked) return LessonStatus.LOCKED;
  if (userProgress && userProgress.is_passed) return LessonStatus.PASSED;
  if (userProgress && userProgress.max_speed_achieved >= 70 && userProgress.highest_accuracy >= 80) return LessonStatus.READY;
  return LessonStatus.LOCKED;
};

const getMilestoneStatus = (milestone, lessonsStatuses, isFirstMilestone, isLocked) => {
  if (isFirstMilestone) {
    const allPassed = lessonsStatuses.every(status => status === LessonStatus.PASSED);
    if (allPassed) return MilestoneStatus.COMPLETED;
    return MilestoneStatus.READY;
  }
  
  if (isLocked) return MilestoneStatus.LOCKED;
  
  const allPassed = lessonsStatuses.every(status => status === LessonStatus.PASSED);
  if (allPassed) return MilestoneStatus.COMPLETED;
  return MilestoneStatus.READY;
};

/**
 * @swagger
 * /api/v1/instruments:
 *   get:
 *     summary: List all available instruments
 *     tags: [Content Management]
 *     responses:
 *       200:
 *         description: Successfully retrieved instruments list
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id:
 *                     type: string
 *                     format: uuid
 *                   name:
 *                     type: string
 *                   midi_program_id:
 *                     type: integer
 *                     nullable: true
 *                   cover_image_url:
 *                     type: string
 *                     nullable: true
 */
router.get('/instruments', async (req, res) => {
  try {
    const instruments = await Instrument.findAll();
    res.json(instruments);
  } catch (error) {
    logger.error('Error fetching instruments:', error);
    res.status(500).json({
      error: {
        message: 'Failed to fetch instruments',
        code: 'INSTRUMENTS_FETCH_ERROR'
      }
    });
  }
});

/**
 * @swagger
 * /api/v1/instruments/{instrument_id}/courses:
 *   get:
 *     summary: Get courses for an instrument
 *     tags: [Content Management]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: instrument_id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Successfully retrieved courses with progress
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id:
 *                     type: string
 *                     format: uuid
 *                   title:
 *                     type: string
 *                   difficulty_level:
 *                     type: string
 *                     nullable: true
 *                   cover_image_url:
 *                     type: string
 *                     nullable: true
 *                   instrument_id:
 *                     type: string
 *                     format: uuid
 *                   progress_percent:
 *                     type: integer
 *                     minimum: 0
 *                     maximum: 100
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Instrument not found
 */
router.get('/instruments/:instrument_id/courses', authenticateToken, async (req, res) => {
  try {
    const { instrument_id } = req.params;
    const userId = req.userId;
    
    const courses = await Course.findAll({
      where: { instrument_id },
      include: [{
        model: Instrument,
        as: 'instrument',
        attributes: ['id', 'name']
      }]
    });

    const coursesWithProgress = [];
    
    for (const course of courses) {
      const progressPercent = await getCourseProgress(course.id, userId, {
        Lesson,
        UserProgress,
        Milestone
      });
      
      coursesWithProgress.push({
        id: course.id,
        title: course.title,
        difficulty_level: course.difficulty_level,
        cover_image_url: course.cover_image_url,
        instrument_id: course.instrument_id,
        progress_percent: progressPercent
      });
    }

    res.json(coursesWithProgress);
  } catch (error) {
    logger.error('Error fetching courses:', error);
    res.status(500).json({
      error: {
        message: 'Failed to fetch courses',
        code: 'COURSES_FETCH_ERROR'
      }
    });
  }
});

/**
 * @swagger
 * /api/v1/courses/{course_id}/path:
 *   get:
 *     summary: Get detailed course learning path
 *     tags: [Content Management]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: course_id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Successfully retrieved course path
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: string
 *                   format: uuid
 *                 title:
 *                   type: string
 *                 difficulty_level:
 *                   type: string
 *                   nullable: true
 *                 cover_image_url:
 *                   type: string
 *                   nullable: true
 *                 milestones:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         format: uuid
 *                       title:
 *                         type: string
 *                       order_index:
 *                         type: integer
 *                       description:
 *                         type: string
 *                         nullable: true
 *                       status:
 *                         type: string
 *                         enum: [locked, ready, completed]
 *                       lessons:
 *                         type: array
 *                         items:
 *                           type: object
 *                           properties:
 *                             id:
 *                               type: string
 *                               format: uuid
 *                             title:
 *                               type: string
 *                             difficulty:
 *                               type: string
 *                               nullable: true
 *                             order_index:
 *                               type: integer
 *                             xml_file_path:
 *                               type: string
 *                               nullable: true
 *                             xml_content:
 *                               type: string
 *                               nullable: true
 *                             original_page_image_path:
 *                               type: string
 *                               nullable: true
 *                             target_tempo_bpm:
 *                               type: integer
 *                               nullable: true
 *                             status:
 *                               type: string
 *                               enum: [locked, ready, passed]
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Course not found
 */
router.get('/courses/:course_id/path', authenticateToken, async (req, res) => {
  try {
    const { course_id } = req.params;
    const userId = req.userId;
    
    // Get course with milestones and lessons
    const course = await Course.findByPk(course_id, {
      include: [{
        model: Milestone,
        as: 'milestones',
        include: [{
          model: Lesson,
          as: 'lessons',
          order: [['order_index', 'ASC']]
        }],
        order: [['order_index', 'ASC']]
      }]
    });

    if (!course) {
      return res.status(404).json({
        error: {
          message: 'Course not found',
          code: 'COURSE_NOT_FOUND'
        }
      });
    }

    // Get user progress for all lessons
    const userProgress = await UserProgress.findAll({
      where: { user_id: userId }
    });
    
    const userProgressMap = {};
    userProgress.forEach(progress => {
      userProgressMap[progress.lesson_id] = progress;
    });

    // Check if user is new (no progress)
    const isNewUser = userProgress.length === 0;

    const courseResponse = {
      id: course.id,
      title: course.title,
      difficulty_level: course.difficulty_level,
      cover_image_url: course.cover_image_url,
      milestones: []
    };

    let previousMilestoneCompleted = true;

    course.milestones.forEach((milestone, milestoneIndex) => {
      const milestoneResponse = {
        id: milestone.id,
        title: milestone.title,
        order_index: milestone.order_index,
        description: milestone.description,
        status: MilestoneStatus.LOCKED,
        lessons: []
      };

      let allLessonsInMilestonePassed = true;
      let previousLessonPassed = true;
      const lessonStatuses = [];

      milestone.lessons.forEach((lesson, lessonIndex) => {
        const progress = userProgressMap[lesson.id];
        
        // Determine if lesson is locked
        let isLocked = !previousMilestoneCompleted || !previousLessonPassed;
        
        // Special logic for new user: unlock first lesson of first milestone
        if (isNewUser && milestoneIndex === 0 && lessonIndex === 0) {
          isLocked = false;
        }

        const lessonStatus = getLessonStatus(lesson, progress, isLocked);
        lessonStatuses.push(lessonStatus);

        if (lessonStatus !== LessonStatus.PASSED) {
          previousLessonPassed = false;
          allLessonsInMilestonePassed = false;
        }

        milestoneResponse.lessons.push({
          id: lesson.id,
          title: lesson.title,
          difficulty: lesson.difficulty,
          order_index: lesson.order_index,
          xml_file_path: null, // Could be mapped if needed
          xml_content: lesson.xml_content,
          original_page_image_path: lesson.original_page_image_path,
          target_tempo_bpm: lesson.target_tempo_bpm,
          status: lessonStatus
        });
      });

      // Determine milestone status
      const isFirstMilestone = milestoneIndex === 0;
      const isLocked = !previousMilestoneCompleted && !isFirstMilestone;
      
      milestoneResponse.status = getMilestoneStatus(
        milestone,
        lessonStatuses,
        isFirstMilestone,
        isLocked
      );

      previousMilestoneCompleted = allLessonsInMilestonePassed;
      courseResponse.milestones.push(milestoneResponse);
    });

    res.json(courseResponse);
  } catch (error) {
    logger.error('Error fetching course path:', error);
    res.status(500).json({
      error: {
        message: 'Failed to fetch course path',
        code: 'COURSE_PATH_FETCH_ERROR'
      }
    });
  }
});

/**
 * @swagger
 * /api/v1/assets/signed-url:
 *   get:
 *     summary: Get signed URL for private asset
 *     tags: [Content Management]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: file_path
 *         required: true
 *         schema:
 *           type: string
 *         description: Path to the asset file within the storage bucket
 *     responses:
 *       200:
 *         description: Successfully generated signed URL
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 signed_url:
 *                   type: string
 *                   description: Time-limited signed URL for accessing private assets
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Asset not found or inaccessible
 *       500:
 *         description: Failed to generate signed URL
 */
router.get('/assets/signed-url', authenticateToken, async (req, res) => {
  try {
    const { file_path } = req.query;
    
    if (!file_path) {
      return res.status(422).json({
        error: {
          message: 'file_path parameter is required',
          code: 'MISSING_FILE_PATH'
        }
      });
    }

        const cleanPath = file_path.replace(/^\/+/, '');
    const bucketName = process.env.SUPABASE_STORAGE_BUCKET || 'content_bucket';
    
    const { data, error } = await supabase.storage
      .from(bucketName)
      .createSignedUrl(cleanPath, 3600); // 1 hour expiry

    if (error || !data?.signedURL) {
      return res.status(404).json({
        error: {
          message: 'Could not generate signed URL',
          code: 'SIGNED_URL_GENERATION_FAILED'
        }
      });
    }

    res.json({ signed_url: data.signedURL });
  } catch (error) {
    logger.error('Error generating signed URL:', error);
    res.status(500).json({
      error: {
        message: 'Failed to generate signed URL',
        code: 'SIGNED_URL_ERROR'
      }
    });
  }
});

module.exports = router;