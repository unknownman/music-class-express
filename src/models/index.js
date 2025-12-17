const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const { v4: uuidv4 } = require('uuid');

const User = sequelize.define('User', {
  id: {
    type: DataTypes.UUID,
    defaultValue: () => uuidv4(),
    primaryKey: true,
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    validate: {
      isEmail: true
    }
  },
  hashed_password: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  full_name: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  instrument: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  is_active: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
}, {
  tableName: 'users',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

const Profile = sequelize.define('Profile', {
  id: {
    type: DataTypes.UUID,
    defaultValue: () => uuidv4(),
    primaryKey: true,
  },
  user_id: {
    type: DataTypes.UUID,
    allowNull: false,
    unique: true,
    references: {
      model: User,
      key: 'id',
    },
  },
  username: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
  avatar_url: {
    type: DataTypes.STRING,
    allowNull: true,
  },
}, {
  tableName: 'profiles',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
});

const Instrument = sequelize.define('Instrument', {
  id: {
    type: DataTypes.UUID,
    defaultValue: () => uuidv4(),
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  midi_program_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  cover_image_url: {
    type: DataTypes.STRING,
    allowNull: true,
  },
}, {
  tableName: 'instruments',
  timestamps: false,
});

const Course = sequelize.define('Course', {
  id: {
    type: DataTypes.UUID,
    defaultValue: () => uuidv4(),
    primaryKey: true,
  },
  instrument_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: Instrument,
      key: 'id',
    },
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  difficulty_level: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  cover_image_url: {
    type: DataTypes.STRING,
    allowNull: true,
  },
}, {
  tableName: 'courses',
  timestamps: false,
});

const Milestone = sequelize.define('Milestone', {
  id: {
    type: DataTypes.UUID,
    defaultValue: () => uuidv4(),
    primaryKey: true,
  },
  course_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: Course,
      key: 'id',
    },
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  order_index: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
}, {
  tableName: 'milestones',
  timestamps: false,
});

const Lesson = sequelize.define('Lesson', {
  id: {
    type: DataTypes.UUID,
    defaultValue: () => uuidv4(),
    primaryKey: true,
  },
  milestone_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: Milestone,
      key: 'id',
    },
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  difficulty: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  order_index: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  xml_content: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  original_page_image_path: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  target_tempo_bpm: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
}, {
  tableName: 'lessons',
  timestamps: false,
});

const UserProgress = sequelize.define('UserProgress', {
  id: {
    type: DataTypes.UUID,
    defaultValue: () => uuidv4(),
    primaryKey: true,
  },
  user_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: Profile,
      key: 'id',
    },
  },
  lesson_id: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: Lesson,
      key: 'id',
    },
  },
  max_speed_achieved: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    allowNull: false,
  },
  highest_accuracy: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    allowNull: false,
  },
  is_passed: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    allowNull: false,
  },
}, {
  tableName: 'user_progress',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  indexes: [
    {
      unique: true,
      fields: ['user_id', 'lesson_id']
    }
  ]
});

// Define relationships
User.hasOne(Profile, { foreignKey: 'user_id', as: 'profile' });
Profile.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

Instrument.hasMany(Course, { foreignKey: 'instrument_id', as: 'courses' });
Course.belongsTo(Instrument, { foreignKey: 'instrument_id', as: 'instrument' });

Course.hasMany(Milestone, { foreignKey: 'course_id', as: 'milestones' });
Milestone.belongsTo(Course, { foreignKey: 'course_id', as: 'course' });

Milestone.hasMany(Lesson, { foreignKey: 'milestone_id', as: 'lessons' });
Lesson.belongsTo(Milestone, { foreignKey: 'milestone_id', as: 'milestone' });

Profile.hasMany(UserProgress, { foreignKey: 'user_id', as: 'userProgress' });
UserProgress.belongsTo(Profile, { foreignKey: 'user_id', as: 'profile' });

Lesson.hasMany(UserProgress, { foreignKey: 'lesson_id', as: 'userProgress' });
UserProgress.belongsTo(Lesson, { foreignKey: 'lesson_id', as: 'lesson' });

// Note: Unique constraint is already defined in the model definition

module.exports = {
  User,
  Profile,
  Instrument,
  Course,
  Milestone,
  Lesson,
  UserProgress,
};