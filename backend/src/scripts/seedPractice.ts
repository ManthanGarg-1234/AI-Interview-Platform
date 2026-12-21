import type { Model } from 'mongoose';
import type { PracticeQuestion } from '../services/practiceCatalog.types';

require('dotenv').config();
const mongoose = require('mongoose');
const PracticeQuestionModel: Model<SeedRecord> = require('../models/PracticeQuestion.model');
const { knownQuestions } = require('../services/practiceCatalog') as {
  knownQuestions: PracticeQuestion[];
};

type SeedRecord = Partial<PracticeQuestion> & {
  slug: string;
  active?: boolean;
  answerKey?: unknown;
};

const stable = (value: unknown): string =>
  JSON.stringify(value, (key, item: unknown) =>
    key === '_id' || key === '__v' || key === 'createdAt' || key === 'updatedAt'
      ? undefined
      : item,
  ) ?? '';

const validate = (question: PracticeQuestion): string | null => {
  if (!question.title?.trim() || !question.slug?.trim() || !question.sheet || !question.topic) return 'missing required catalog metadata';
  if (question.mode === 'INTERNAL') {
    if (!question.content?.trim() || !question.explanation?.trim()) return 'internal question needs content and explanation';
    if (question.practiceType === 'single_choice' || question.practiceType === 'multiple_choice') {
      if (!Array.isArray(question.options) || question.options.length < 2) return 'choice question needs at least two options';
      const ids = new Set(question.options.map((option) => option.id));
      const keys = question.practiceType === 'multiple_choice' ? question.answerKey : [question.answerKey];
      if (!Array.isArray(keys) || !keys.length || keys.some((key) => !ids.has(String(key)))) return 'choice answer key does not match options';
    } else if (question.practiceType === 'numeric') {
      if (!Number.isFinite(Number(question.answerKey))) return 'numeric question needs a numeric answer';
    } else if (question.practiceType === 'conceptual') {
      if (!question.referenceAnswer?.trim()) return 'conceptual question needs a reference answer';
    } else return 'unsupported internal question type';
    if (question.destinations?.length) return 'internal questions must not require an external destination';
  } else {
    if (question.practiceType !== 'external_resource' || !question.destinations?.length) return 'external question needs a practice destination';
    for (const destination of question.destinations) {
      try { if (new URL(destination.url).protocol !== 'https:' || !destination.platform?.trim()) return 'invalid or non-HTTPS practice destination'; }
      catch { return 'invalid or non-HTTPS practice destination'; }
    }
  }
  return null;
};

async function seed() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is required.');
  await mongoose.connect(process.env.MONGO_URI);
  let inserted = 0; let updated = 0; let skipped = 0; let failed = 0;
  try {
    const existingQuestions: SeedRecord[] = await PracticeQuestionModel.find({
      slug: { $in: knownQuestions.map((question) => question.slug) },
    })
      .select('+answerKey +explanation +referenceAnswer')
      .lean();
    const existingBySlug = new Map(existingQuestions.map((question) => [question.slug, question]));
    for (const question of knownQuestions) {
      const issue = validate(question);
      if (issue) { console.warn(`Failed ${question.slug}: ${issue}.`); failed += 1; continue; }
      const payload: SeedRecord = {
        ...question,
        active: true,
        source: question.source || question.destinations?.[0]?.platform || 'Original question authored for HirePulseAI',
      };
      const existing = existingBySlug.get(question.slug);
      const existingPayload = existing && Object.fromEntries(
        (Object.keys(payload) as Array<keyof SeedRecord>).map((key) => [key, existing[key]]),
      );
      if (existing && stable(existingPayload) === stable(payload)) { skipped += 1; continue; }
      const result = await PracticeQuestionModel.updateOne({ slug: question.slug }, { $set: payload }, { upsert: true, runValidators: true });
      inserted += result.upsertedCount || 0;
      if (result.matchedCount && result.modifiedCount) updated += 1;
    }
    const published = await PracticeQuestionModel.countDocuments({ active: true });
    console.log(`Practice seed complete: ${inserted} inserted, ${updated} updated, ${skipped} unchanged, ${failed} failed, ${published} active questions in database.`);
  } finally { await mongoose.disconnect(); }
}

seed().catch(async (error) => { console.error(error); await mongoose.disconnect(); process.exitCode = 1; });
