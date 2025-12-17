const { sequelize } = require('../config/database');
const { User, Profile, Instrument, Course, Milestone, Lesson, UserProgress } = require('../models');
const bcrypt = require('bcrypt');
const logger = require('../utils/logger');

const seedData = async () => {
  try {
    logger.info('Starting database seeding...');
    
    // Sync database
    await sequelize.sync({ force: true });
    logger.info('Database synchronized');

    // Create instruments
    const instruments = await Instrument.bulkCreate([
      { name: 'Guitar', midi_program_id: 24, cover_image_url: 'https://example.com/guitar.jpg' },
      { name: 'Piano', midi_program_id: 0, cover_image_url: 'https://example.com/piano.jpg' },
      { name: 'Violin', midi_program_id: 40, cover_image_url: 'https://example.com/violin.jpg' },
      { name: 'Drums', midi_program_id: 128, cover_image_url: 'https://example.com/drums.jpg' }
    ]);

    logger.info(`Created ${instruments.length} instruments`);

    // Create courses for guitar
    const guitarCourses = await Course.bulkCreate([
      {
        instrument_id: instruments[0].id,
        title: 'Guitar Fundamentals',
        difficulty_level: 'Beginner',
        cover_image_url: 'https://example.com/guitar-fundamentals.jpg'
      },
      {
        instrument_id: instruments[0].id,
        title: 'Advanced Guitar Techniques',
        difficulty_level: 'Advanced',
        cover_image_url: 'https://example.com/advanced-guitar.jpg'
      }
    ]);

    // Create courses for piano
    const pianoCourses = await Course.bulkCreate([
      {
        instrument_id: instruments[1].id,
        title: 'Piano for Beginners',
        difficulty_level: 'Beginner',
        cover_image_url: 'https://example.com/piano-beginners.jpg'
      }
    ]);

    logger.info(`Created ${guitarCourses.length + pianoCourses.length} courses`);

    // Create milestones for first guitar course
    const milestones = await Milestone.bulkCreate([
      {
        course_id: guitarCourses[0].id,
        title: 'Getting Started',
        order_index: 1,
        description: 'Learn the basics of guitar playing and music theory'
      },
      {
        course_id: guitarCourses[0].id,
        title: 'Basic Chords',
        order_index: 2,
        description: 'Master essential open chords and chord progressions'
      },
      {
        course_id: guitarCourses[0].id,
        title: 'First Songs',
        order_index: 3,
        description: 'Apply your knowledge to play your first songs'
      }
    ]);

    logger.info(`Created ${milestones.length} milestones`);

    // Create lessons
    const lessons = await Lesson.bulkCreate([
      // Milestone 1: Getting Started
      {
        milestone_id: milestones[0].id,
        title: 'Introduction to Guitar',
        difficulty: 'Beginner',
        order_index: 1,
        xml_content: '<?xml version="1.0" encoding="UTF-8"?><scorepartwise/>',
        target_tempo_bpm: 60
      },
      {
        milestone_id: milestones[0].id,
        title: 'Proper Hand Position',
        difficulty: 'Beginner',
        order_index: 2,
        xml_content: '<?xml version="1.0" encoding="UTF-8"?><scorepartwise/>',
        target_tempo_bpm: 80
      },
      {
        milestone_id: milestones[0].id,
        title: 'Reading Tablature',
        difficulty: 'Beginner',
        order_index: 3,
        xml_content: '<?xml version="1.0" encoding="UTF-8"?><scorepartwise/>',
        target_tempo_bpm: 70
      },
      // Milestone 2: Basic Chords
      {
        milestone_id: milestones[1].id,
        title: 'The C Major Chord',
        difficulty: 'Beginner',
        order_index: 1,
        xml_content: '<?xml version="1.0" encoding="UTF-8"?><scorepartwise/>',
        target_tempo_bpm: 90
      },
      {
        milestone_id: milestones[1].id,
        title: 'The G Major Chord',
        difficulty: 'Beginner',
        order_index: 2,
        xml_content: '<?xml version="1.0" encoding="UTF-8"?><scorepartwise/>',
        target_tempo_bpm: 90
      },
      {
        milestone_id: milestones[1].id,
        title: 'Chord Transitions',
        difficulty: 'Intermediate',
        order_index: 3,
        xml_content: '<?xml version="1.0" encoding="UTF-8"?><scorepartwise/>',
        target_tempo_bpm: 100
      },
      // Milestone 3: First Songs
      {
        milestone_id: milestones[2].id,
        title: 'Simple Melody',
        difficulty: 'Beginner',
        order_index: 1,
        xml_content: '<?xml version="1.0" encoding="UTF-8"?><scorepartwise/>',
        target_tempo_bpm: 80
      },
      {
        milestone_id: milestones[2].id,
        title: 'Song with Chords',
        difficulty: 'Intermediate',
        order_index: 2,
        xml_content: '<?xml version="1.0" encoding="UTF-8"?><scorepartwise/>',
        target_tempo_bpm: 120
      }
    ]);

    logger.info(`Created ${lessons.length} lessons`);

    // Create sample users
    const hashedPassword = await bcrypt.hash('password123', 10);
    
    const users = await User.bulkCreate([
      {
        email: 'student@example.com',
        hashed_password: hashedPassword,
        full_name: 'Student User',
        instrument: 'Guitar',
        is_active: true
      },
      {
        email: 'teacher@example.com',
        hashed_password: hashedPassword,
        full_name: 'Teacher User',
        instrument: 'Piano',
        is_active: true
      }
    ]);

    logger.info(`Created ${users.length} users`);

    // Create profiles for users
    const profiles = await Profile.bulkCreate([
      {
        user_id: users[0].id,
        username: 'student',
        avatar_url: 'https://example.com/student-avatar.jpg'
      },
      {
        user_id: users[1].id,
        username: 'teacher',
        avatar_url: 'https://example.com/teacher-avatar.jpg'
      }
    ]);

    logger.info('Created user profiles');

    // Create sample progress for first user (use profile.id, not user.id)
    const sampleProgress = await UserProgress.bulkCreate([
      {
        user_id: profiles[0].id, // Use profile ID
        lesson_id: lessons[0].id,
        max_speed_achieved: 85,
        highest_accuracy: 92,
        is_passed: true
      },
      {
        user_id: profiles[0].id, // Use profile ID
        lesson_id: lessons[1].id,
        max_speed_achieved: 75,
        highest_accuracy: 85,
        is_passed: false
      }
    ]);

    logger.info(`Created ${sampleProgress.length} progress records`);

    logger.info('Database seeding completed successfully!');
    
    console.log('\n🎵 Sample Data Created:');
    console.log('📧 Users:');
    console.log('   student@example.com (password: password123)');
    console.log('   teacher@example.com (password: password123)');
    console.log(`🎸 ${instruments.length} instruments`);
    console.log(`📚 ${guitarCourses.length + pianoCourses.length} courses`);
    console.log(`🎯 ${milestones.length} milestones`);
    console.log(`📝 ${lessons.length} lessons`);

  } catch (error) {
    logger.error('Error seeding database:', error);
    process.exit(1);
  }
};

// Run seeding if this file is executed directly
if (require.main === module) {
  seedData()
    .then(() => {
      logger.info('Seeding completed. Exiting...');
      process.exit(0);
    })
    .catch((error) => {
      logger.error('Seeding failed:', error);
      process.exit(1);
    });
}

module.exports = { seedData };