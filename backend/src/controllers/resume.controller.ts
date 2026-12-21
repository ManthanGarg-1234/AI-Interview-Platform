import type { Request as ExpressRequest, Response as ExpressResponse, NextFunction as ExpressNextFunction } from 'express';
import type { Model, Types } from 'mongoose';

type ResumeRecord = {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  fileName: string;
  originalName: string;
  fileUrl: string;
  publicId: string;
  fileSize?: number;
  mimeType?: string;
  extractedText?: string | null;
  parsedData?: unknown;
  isParsed: boolean;
  isDefault: boolean;
  parseStatus: string;
  parseError?: string | null;
  versionGroupId?: string | null;
  versionNumber: number;
  versionLabel: string;
  parentResumeId?: Types.ObjectId | null;
  targetRole: string;
};
type CloudinaryUploadResult = { secure_url: string; public_id: string; url?: string; bytes: number };
type ResumeChunk = { content: string; metadata: { type: string; section: string } };

const { extractDocumentText, DOCX_MIME } = require('../utils/documentExtractor');
const crypto = require('crypto');
const path = require('path');
const mongoose = require('mongoose');
const Resume: Model<ResumeRecord> = require('../models/Resume.model');
const cloudinary = require('../config/cloudinary');
const { isCloudinaryConfigured } = require('../config/cloudinary');
const AppError = require('../utils/AppError');
const logger = require('../config/logger');
const { parseResumeAndJD } = require('../services/ai.service');
const { chunkResumeAndJD, estimateTokens } = require('../services/chunking.service');
const { normalizeText } = require('../utils/normalizer');
const { enqueueNotification } = require('../services/notification.service');

const hasValidDocumentMagicBytes = (buffer: Buffer, mimetype: string) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return false;
  if (mimetype === 'application/pdf') {
    return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    return buffer[0] === 0x50 && buffer[1] === 0x4b; // PK zip header
  }
  if (mimetype === 'application/msword') {
    return buffer[0] === 0xd0 && buffer[1] === 0xcf && buffer[2] === 0x11 && buffer[3] === 0xe0;
  }
  return false;
};

const uploadResumeToCloudinary = (file: { originalname: string; buffer: Buffer }) => new Promise<CloudinaryUploadResult>((resolve, reject) => {
  const extension = path.extname(file.originalname).toLowerCase();
  const safeBaseName = path.basename(file.originalname, extension)
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'resume';

  const stream = cloudinary.uploader.upload_stream({
    folder: 'ai-interview/resumes',
    allowed_formats: ['pdf', 'doc', 'docx'],
    resource_type: 'raw',
    public_id: `${safeBaseName}-${crypto.randomUUID()}${extension}`,
  }, (error: Error | undefined, result?: CloudinaryUploadResult) => {
    if (error) return reject(error);
    if (!result) return reject(new Error('Resume upload returned no result.'));
    resolve(result);
  });

  stream.on('error', reject);
  stream.end(file.buffer);
});

// ─── POST /api/resumes/upload ─────────────────────────────────────
exports.uploadResume = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!req.file) {
    return next(new AppError('Please upload a file.', 400));
  }

  const { originalname, size, mimetype, buffer } = req.file;
  if (!hasValidDocumentMagicBytes(buffer, mimetype)) {
    return next(new AppError('The uploaded file content does not match a valid PDF or Word document.', 400));
  }

  if (!isCloudinaryConfigured()) {
    return next(new AppError('Resume storage service is not configured. Please configure Cloudinary credentials.', 503));
  }

  let extractedText = null;
  let parseStatus = 'pending';
  let parseError = null;

  if (mimetype === 'application/pdf' || mimetype === DOCX_MIME) {
    try {
      extractedText = await extractDocumentText(buffer, mimetype);
      parseStatus = extractedText ? 'parsed' : 'failed';
      if (!extractedText) {
        parseError = 'No selectable text was found in this document.';
      }
    } catch (error: unknown) {
      parseStatus = 'failed';
      const detail = String(error instanceof Error ? error.message : 'Unknown document parsing error').slice(0, 180);
      parseError = `Document parsing failed: ${detail}`;
      logger.warn(`[Resume] Text extraction failed (${mimetype}): ${detail}`);
    }
  } else {
    parseStatus = 'failed';
    parseError = 'Automatic text extraction supports PDF and DOCX files. Please upload PDF or DOCX.';
  }

  let cloudinaryFile;
  try {
    cloudinaryFile = await uploadResumeToCloudinary(req.file);
  } catch (error: unknown) {
    logger.warn(`[Resume] Cloudinary upload failed: ${error instanceof Error ? error.message : 'unknown'}`);
    return next(new AppError('Failed to upload resume to storage. Please try again.', 502));
  }

  let parsedData = null;
  let isParsed = false;
  if (extractedText) {
    try {
      parsedData = await parseResumeAndJD(extractedText, '');
      isParsed = true;
    } catch {
      // Non-fatal — raw text still stored
    }
  }

  let versionGroupId = crypto.randomUUID();
  let versionNumber = 1;
  let parentResumeId = null;
  const requestedParentId = req.body?.parentResumeId;
  if (requestedParentId && mongoose.isValidObjectId(requestedParentId)) {
    const parent = await Resume.findOne({ _id: requestedParentId, userId: req.user._id }).select('versionGroupId versionNumber');
    if (parent) {
      parentResumeId = parent._id;
      versionGroupId = parent.versionGroupId || String(parent._id);
      const latestInGroup = await Resume.findOne({ userId: req.user._id, versionGroupId }).sort({ versionNumber: -1 }).select('versionNumber');
      versionNumber = (latestInGroup?.versionNumber || parent.versionNumber || 1) + 1;
    }
  }

  const versionLabel = String(req.body?.versionLabel || `v${versionNumber}`).trim().slice(0, 80) || `v${versionNumber}`;
  const targetRole = String(req.body?.targetRole || '').trim().slice(0, 120);

  let resume;
  try {
    resume = await Resume.create({
      userId: req.user._id,
      fileName: cloudinaryFile.public_id,
      originalName: path.basename(String(originalname || 'resume')).slice(0, 180),
      fileUrl: cloudinaryFile.secure_url || cloudinaryFile.url,
      publicId: cloudinaryFile.public_id,
      fileSize: cloudinaryFile.bytes || size,
      mimeType: mimetype,
      extractedText,
      parseStatus,
      parsedData,
      isParsed,
      parseError,
      isDefault: false,
      versionGroupId,
      versionNumber,
      versionLabel,
      parentResumeId,
      targetRole,
    });

    const count = await Resume.countDocuments({ userId: req.user._id });
    if (count === 1) {
      resume.isDefault = true;
      await resume.save();
    }

    if (resume.parseStatus === 'parsed') {
      enqueueNotification({
        userId: req.user._id,
        type: 'resume_parsed',
        category: 'resume',
        title: `Resume parsed: ${resume.originalName}`,
        message: 'Your resume text was extracted and is ready for ATS matching and tailored interviews.',
        link: '/resumes',
        dedupeKey: `resume-parsed:${resume._id}`,
      }).catch(() => {});
    }
  } catch (dbErr: unknown) {
    // Cleanup orphaned uploaded file if persistence fails
    await cloudinary.uploader.destroy(cloudinaryFile.public_id, { resource_type: 'raw' }).catch(() => {});
    return next(dbErr);
  }

  const resumeResponse = resume.toObject();
  delete resumeResponse.extractedText;
  res.status(201).json({ success: true, resume: resumeResponse });
};

// ─── GET /api/resumes ─────────────────────────────────────────────
exports.getMyResumes = async (req: ExpressRequest, res: ExpressResponse) => {
  const resumes = await Resume.find({ userId: req.user._id })
    .select('-extractedText')
    .sort('-createdAt');
  res.status(200).json({ success: true, count: resumes.length, resumes });
};

// ─── DELETE /api/resumes/:id ──────────────────────────────────────
exports.deleteResume = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid resume ID.', 400));
  const resume = await Resume.findOne({ _id: req.params.id, userId: req.user._id });
  if (!resume) return next(new AppError('Resume not found.', 404));

  try {
    if (isCloudinaryConfigured() && resume.publicId) {
      await cloudinary.uploader.destroy(resume.publicId, { resource_type: 'raw' });
    }
  } catch (err: unknown) {
    logger.warn(`[Resume] Failed to destroy Cloudinary object: ${err instanceof Error ? err.message : 'unknown'}`);
  }

  await resume.deleteOne();
  res.status(200).json({ success: true, message: 'Resume deleted successfully.' });
};

// ─── PATCH /api/resumes/:id/default ──────────────────────────────
exports.setDefaultResume = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid resume ID.', 400));
  const resume = await Resume.findOne({ _id: req.params.id, userId: req.user._id });
  if (!resume) return next(new AppError('Resume not found.', 404));

  resume.isDefault = true;
  await resume.save();

  res.status(200).json({ success: true, message: 'Default resume updated.', resume });
};

// ─── POST /api/resumes/:id/parse ──────────────────────────────────
exports.parseResume = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid resume ID.', 400));
  const resume = await Resume.findOne({ _id: req.params.id, userId: req.user._id });
  if (!resume) return next(new AppError('Resume not found.', 404));

  if (!resume.extractedText) {
    return next(new AppError(
      resume.parseError || 'No text was extracted from this resume. Delete it and upload the PDF again.',
      400,
    ));
  }

  const jdText = String(req.body?.jobDescription || '').slice(0, 5000);

  try {
    const parsedData = await parseResumeAndJD(resume.extractedText, jdText);
    resume.parsedData = parsedData;
    resume.isParsed = true;
    await resume.save();

    enqueueNotification({
      userId: req.user._id,
      type: 'resume_parsed',
      category: 'resume',
      title: `Resume analysis complete: ${resume.originalName}`,
      message: 'Structured skills and experience were extracted from your resume.',
      link: '/resumes',
      dedupeKey: `resume-ai-parsed:${resume._id}`,
    }).catch(() => {});

    res.status(200).json({ success: true, parsedData });
  } catch (err: unknown) {
    return next(new AppError(`AI parsing failed: ${err instanceof Error ? err.message : 'unknown error'}`, 503));
  }
};

// ─── POST /api/resumes/chunk-preview ──────────────────────────────
exports.chunkPreview = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const { resumeText = '', jobDescription = '' } = req.body;

  if (!resumeText && !jobDescription) {
    return next(new AppError('Provide at least one of resumeText or jobDescription.', 400));
  }

  const chunks: ResumeChunk[] = chunkResumeAndJD(String(resumeText).slice(0, 20000), String(jobDescription).slice(0, 10000));

  const enriched = chunks.map((chunk, i) => ({
    index: i,
    content: chunk.content,
    normalizedContent: normalizeText(chunk.content),
    metadata: chunk.metadata,
    estimatedTokens: estimateTokens(chunk.content),
    charCount: chunk.content.length,
  }));

  const summary = {
    totalChunks: enriched.length,
    resumeChunks: enriched.filter((c) => c.metadata.type === 'resume').length,
    jdChunks: enriched.filter((c) => c.metadata.type === 'job_description').length,
    sectionsFound: [...new Set(enriched.map((c) => c.metadata.section))],
    avgTokensPerChunk: Math.round(enriched.reduce((s, c) => s + c.estimatedTokens, 0) / (enriched.length || 1)),
    maxTokensInChunk: Math.max(0, ...enriched.map((c) => c.estimatedTokens)),
  };

  res.status(200).json({ success: true, summary, chunks: enriched });
};
