import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import type {
  ApiResponse,
  CounselingRecordDetail,
  CounselingRecordListQuery,
  CounselingSummaryQuery,
  CounselingSummaryResponse,
  CreateCounselingRecordRequest,
  PaginatedResponse,
  UpdateCounselingRecordRequest
} from '../contracts';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/requireRole';
import {
  createCounselingRecord,
  generateCounselingSummary,
  getCounselingRecord,
  listCounselingRecords,
  softDeleteCounselingRecord,
  updateCounselingRecord
} from '../services/counseling-record.service';

const router = Router();
const dateField = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const summaryLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false
});

const createSchema = z.object({
  studentId: z.string().uuid(),
  counselingDate: dateField,
  type: z.enum(['ACADEMIC', 'SCORE', 'ATTITUDE', 'PARENT_MEETING', 'GENERAL']),
  title: z.string().min(1).max(200),
  content: z.string().min(1),
  scoreSummary: z.string().max(1000).optional(),
  strengths: z.string().max(1000).optional(),
  weaknesses: z.string().max(1000).optional(),
  actionItems: z.string().max(1000).optional()
});

const listSchema = z.object({
  studentId: z.string().uuid().optional(),
  from: dateField.optional(),
  to: dateField.optional(),
  type: z.enum(['ACADEMIC', 'SCORE', 'ATTITUDE', 'PARENT_MEETING', 'GENERAL']).optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional()
});

const updateSchema = createSchema.partial().omit({ studentId: true });

router.use(authenticate);

router.get('/summary', summaryLimiter, requireRole('ADMIN', 'TEACHER', 'STUDENT'), async (req, res, next) => {
  try {
    const query = listSchema.pick({
      studentId: true,
      from: true,
      to: true,
      type: true
    }).parse(req.query) as CounselingSummaryQuery;
    const result = await generateCounselingSummary(req.user!, query);

    res.json({
      success: true,
      data: result
    } satisfies ApiResponse<CounselingSummaryResponse>);
  } catch (error) {
    next(error);
  }
});

router.post('/', requireRole('ADMIN', 'TEACHER'), async (req, res, next) => {
  try {
    const body = createSchema.parse(req.body) as CreateCounselingRecordRequest;
    const result = await createCounselingRecord(req.user!, body);

    res.status(201).json({
      success: true,
      data: result
    } satisfies ApiResponse<CounselingRecordDetail>);
  } catch (error) {
    next(error);
  }
});

router.get('/', requireRole('ADMIN', 'TEACHER', 'STUDENT'), async (req, res, next) => {
  try {
    const query = listSchema.parse(req.query) as CounselingRecordListQuery;
    const result = await listCounselingRecords(req.user!, query);

    res.json({
      success: true,
      data: result
    } satisfies ApiResponse<PaginatedResponse<unknown>>);
  } catch (error) {
    next(error);
  }
});

router.get('/:recordId', requireRole('ADMIN', 'TEACHER', 'STUDENT'), async (req, res, next) => {
  try {
    const result = await getCounselingRecord(req.user!, req.params.recordId);

    res.json({
      success: true,
      data: result
    } satisfies ApiResponse<CounselingRecordDetail>);
  } catch (error) {
    next(error);
  }
});

router.patch('/:recordId', requireRole('ADMIN', 'TEACHER'), async (req, res, next) => {
  try {
    const body = updateSchema.parse(req.body) as UpdateCounselingRecordRequest;
    const result = await updateCounselingRecord(req.user!, req.params.recordId, body);

    res.json({
      success: true,
      data: result
    } satisfies ApiResponse<CounselingRecordDetail>);
  } catch (error) {
    next(error);
  }
});

router.delete('/:recordId', requireRole('ADMIN', 'TEACHER'), async (req, res, next) => {
  try {
    await softDeleteCounselingRecord(req.user!, req.params.recordId);

    res.json({
      success: true,
      data: { archived: true }
    } satisfies ApiResponse);
  } catch (error) {
    next(error);
  }
});

export default router;
