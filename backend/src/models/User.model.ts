import type { HydratedDocument } from 'mongoose';

const mongoose: typeof import('mongoose') = require('mongoose');
const bcrypt = require('bcryptjs');

type UserPasswordFields = {
  password: string;
  passwordChangedAt?: Date | null;
};

const linkSchema = new mongoose.Schema({ platform: { type: String, trim: true, maxlength: 40 }, label: { type: String, trim: true, maxlength: 80 }, url: { type: String, trim: true, maxlength: 500 }, username: { type: String, trim: true, maxlength: 80 }, profileEvidence: { type: String, trim: true, maxlength: 5000, default: '' }, visibility: { type: String, enum: ['private', 'recruiter', 'public'], default: 'private' }, status: { type: String, enum: ['added'], default: 'added' } }, { _id: true });
const projectSchema = new mongoose.Schema({ title: { type: String, trim: true, maxlength: 120 }, shortDescription: { type: String, trim: true, maxlength: 300 }, description: { type: String, trim: true, maxlength: 4000 }, category: { type: String, trim: true, maxlength: 60 }, technologies: [{ type: String, trim: true, maxlength: 50 }], role: { type: String, trim: true, maxlength: 100 }, teamSize: Number, startDate: Date, completionDate: Date, repositoryUrl: String, liveUrl: String, documentationUrl: String, imageUrl: String, features: [{ type: String, trim: true, maxlength: 300 }], challenges: String, contribution: String, status: { type: String, enum: ['Completed', 'In Progress', 'Archived'], default: 'Completed' }, visibility: { type: String, enum: ['private', 'recruiter', 'public'], default: 'private' }, featured: { type: Boolean, default: false }, order: { type: Number, default: 0 } }, { _id: true });
const educationSchema = new mongoose.Schema({ institution: String, degree: String, specialization: String, startYear: Number, graduationYear: Number, currentYear: String, grade: String, coursework: [String] }, { _id: true });
const experienceSchema = new mongoose.Schema({ type: { type: String, enum: ['Internship', 'Full-time', 'Freelance', 'Research', 'Open source', 'Volunteer'], default: 'Internship' }, organization: String, role: String, startDate: Date, endDate: Date, description: String, responsibilities: [String], technologies: [String], achievements: [String] }, { _id: true });
const skillSchema = new mongoose.Schema({ name: { type: String, trim: true, maxlength: 60 }, category: { type: String, trim: true, maxlength: 60 }, proficiency: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced', 'Expert'] }, evidenceSource: { type: String, enum: ['self-reported', 'project', 'practice', 'resume'], default: 'self-reported' } }, { _id: true });
const badgeSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    unlockedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [50, 'Name cannot exceed 50 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false,
    },
    role: {
      type: String,
      enum: ['candidate', 'support', 'content_manager', 'admin', 'super_admin'],
      default: 'candidate',
    },
    avatar: {
      type: String,
      default: null,
    },
    avatarPublicId: { type: String, default: null, select: false },
    profile: {
      headline: { type: String, trim: true, maxlength: 140, default: '' },
      bio: { type: String, trim: true, maxlength: 2000, default: '' },
      location: { type: String, trim: true, maxlength: 120, default: '' },
      phone: { type: String, trim: true, maxlength: 30, default: '' },
      visibility: { type: String, enum: ['private', 'recruiter', 'public'], default: 'private' },
      recruiterVisibility: { type: mongoose.Schema.Types.Mixed, default: {} },
      education: { type: [educationSchema], default: [] },
      experience: { type: [experienceSchema], default: [] },
      skills: { type: [skillSchema], default: [] },
      projects: { type: [projectSchema], default: [] },
      links: { type: [linkSchema], default: [] },
      targetRoles: { type: [String], default: [] },
      industries: { type: [String], default: [] },
      preferredLocations: { type: [String], default: [] },
      employmentPreference: { type: String, enum: ['', 'Internship', 'Full-time', 'Both'], default: '' },
      analysis: { type: mongoose.Schema.Types.Mixed, default: null },
      readiness: { type: mongoose.Schema.Types.Mixed, default: null },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isBanned: {
      type: Boolean,
      default: false,
    },
    credits: {
      type: Number,
      default: 10,
    },
    isPremium: {
      type: Boolean,
      default: false,
    },
    xp: {
      type: Number,
      default: 0,
      min: 0,
      index: true,
    },
    level: {
      type: Number,
      default: 1,
      min: 1,
    },
    streakCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    longestStreak: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastActiveDayKey: {
      type: String,
      default: null,
    },
    badges: {
      type: [badgeSchema],
      default: [],
    },
    lastLogin: {
      type: Date,
      default: null,
    },
    languagePreferences: {
      interfaceLanguage: { type: String, enum: ['English', 'Hindi', 'Punjabi'], default: 'English' },
      interviewLanguage: { type: String, enum: ['English', 'Hindi', 'Punjabi'], default: 'English' },
      explanationLanguage: { type: String, enum: ['English', 'Hindi', 'Punjabi'], default: 'English' },
    },
    totalSessions: {
      type: Number,
      default: 0,
    },
    passwordChangedAt: Date,
    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },
    accountDeletionRequestedAt: {
      type: Date,
      default: null,
    },
    suspendedReason: {
      type: String,
      default: '',
      maxlength: 500,
    },
    supportNotes: {
      type: [
        {
          note: { type: String, required: true, trim: true, maxlength: 1000 },
          adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
          adminName: { type: String, default: '' },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
      select: false,
    },
    notificationPreferences: {
      emailEnabled: { type: Boolean, default: true },
      interviewReminders: { type: Boolean, default: true },
      applicationReminders: { type: Boolean, default: true },
      learningReminders: { type: Boolean, default: true },
      resumeUpdates: { type: Boolean, default: true },
      securityAlerts: { type: Boolean, default: true },
    },
    timezone: { type: String, trim: true, maxlength: 100, default: 'UTC' },
    refreshToken: {
      type: String,
      select: false,
    },
    refreshTokens: {
      type: [
        {
          tokenHash: { type: String, required: true },
          familyId: { type: String, required: true },
          audience: { type: String, enum: ['candidate', 'admin'], required: true },
          expiresAt: { type: Date, required: true },
          createdAt: { type: Date, default: Date.now },
          revokedAt: { type: Date, default: null },
          replacedByHash: { type: String, default: null },
        },
      ],
      default: [],
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

userSchema.index({ isBanned: 1, xp: -1, streakCount: -1 });
userSchema.index({ role: 1, accountDeletionRequestedAt: 1 });

userSchema.virtual('resumes', {
  ref: 'Resume',
  localField: '_id',
  foreignField: 'userId',
});

userSchema.virtual('sessions', {
  ref: 'Session',
  localField: '_id',
  foreignField: 'userId',
});

userSchema.pre('save', async function (this: HydratedDocument<UserPasswordFields>) {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
});

userSchema.methods.comparePassword = async function (
  this: HydratedDocument<UserPasswordFields>,
  candidatePassword: string,
) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.changedPasswordAfter = function (
  this: HydratedDocument<UserPasswordFields>,
  JWTTimestamp: number,
) {
  if (this.passwordChangedAt) {
    const changedTimestamp = parseInt(String(this.passwordChangedAt.getTime() / 1000), 10);
    return JWTTimestamp < changedTimestamp;
  }
  return false;
};

module.exports = mongoose.model('User', userSchema);
