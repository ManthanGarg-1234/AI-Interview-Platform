import type { HydratedDocument, Types } from 'mongoose';

const mongoose: typeof import('mongoose') = require('mongoose');

type ResumeFields = {
  isDefault: boolean;
  userId: Types.ObjectId;
};

const resumeSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    fileName: {
      type: String,
      required: true,
    },
    originalName: {
      type: String,
      required: true,
    },
    fileUrl: {
      type: String,
      required: true,
    },
    publicId: {
      type: String, // Cloudinary public_id for deletion
      required: true,
    },
    fileSize: {
      type: Number, // in bytes
    },
    mimeType: {
      type: String,
      enum: ['application/pdf', 'application/msword',
             'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    },
    extractedText: {
      type: String, // Raw text extracted from PDF/doc
      default: null,
    },
    parsedData: {
      type: mongoose.Schema.Types.Mixed, // Structured JSON from AI parser
      default: null,
    },
    atsAnalysis: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    isParsed: {
      type: Boolean,
      default: false,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
    parseStatus: {
      type: String,
      enum: ['pending', 'parsed', 'failed'],
      default: 'pending',
    },
    parseError: {
      type: String,
      default: null,
    },
    versionGroupId: {
      type: String,
      index: true,
      default: null,
    },
    versionNumber: {
      type: Number,
      default: 1,
      min: 1,
    },
    versionLabel: {
      type: String,
      trim: true,
      maxlength: 80,
      default: 'v1',
    },
    parentResumeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resume',
      default: null,
    },
    targetRole: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    analysisHistory: {
      type: [
        {
          jobTitle: { type: String, default: '' },
          jobDescriptionHash: { type: String, default: '' },
          atsScore: { type: Number, min: 0, max: 100 },
          matchedKeywords: { type: [String], default: [] },
          missingKeywords: { type: [String], default: [] },
          summary: { type: String, default: '' },
          bulletRewrites: { type: [mongoose.Schema.Types.Mixed], default: [] },
          evaluatedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

// Ensure only one default resume per user
resumeSchema.pre('save', async function (this: HydratedDocument<ResumeFields>) {
  if (this.isDefault) {
    await this.model('Resume').updateMany(
      { userId: this.userId, _id: { $ne: this._id } },
      { isDefault: false }
    );
  }
});

module.exports = mongoose.model('Resume', resumeSchema);
