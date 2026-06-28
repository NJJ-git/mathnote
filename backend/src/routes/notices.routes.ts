import { Router } from 'express';
import { z } from 'zod';
import type {
  ApiResponse,
  CreateNoticeRequest,
  NoticeDetail,
  NoticeListQuery,
  PaginatedResponse,
  ReadReceiptItem,
  UpdateNoticeRequest
} from '../contracts';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/requireRole';
import {
  archiveNotice,
  createNotice,
  getNoticeDetail,
  getReadReceipts,
  listNotices,
  updateNotice
} from '../services/notice.service';

const router = Router();

const dateField = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const createNoticeSchema = z
  .object({
    title: z.string().min(1).max(200),
    body: z.string().min(1),
    homework: z.string().max(1000).optional(),
    materials: z.string().max(1000).optional(),
    examDate: dateField.optional(),
    noticeDate: dateField,
    targetStudentIds: z.array(z.string().uuid()).optional(),
    targetClassIds: z.array(z.string().uuid()).optional(),
    status: z.enum(['DRAFT', 'PUBLISHED'])
  })
  .refine(
    (value) => (value.targetStudentIds?.length ?? 0) > 0 || (value.targetClassIds?.length ?? 0) > 0,
    { message: '대상 학생 또는 반을 하나 이상 지정해야 합니다' }
  );

const updateNoticeSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  body: z.string().min(1).optional(),
  homework: z.string().max(1000).optional(),
  materials: z.string().max(1000).optional(),
  examDate: dateField.nullable().optional(),
  noticeDate: dateField.optional(),
  targetStudentIds: z.array(z.string().uuid()).optional(),
  targetClassIds: z.array(z.string().uuid()).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional()
});

const noticeListQuerySchema = z.object({
  from: dateField.optional(),
  to: dateField.optional(),
  studentId: z.string().uuid().optional(),
  classId: z.string().uuid().optional(),
  readStatus: z.enum(['read', 'unread', 'all']).optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional()
});

router.use(authenticate);

router.post('/', requireRole('ADMIN', 'TEACHER'), async (req, res, next) => {
  try {
    const body = createNoticeSchema.parse(req.body) as CreateNoticeRequest;
    const notice = await createNotice(req.user!, body);

    res.status(201).json({
      success: true,
      data: notice
    } satisfies ApiResponse<NoticeDetail>);
  } catch (error) {
    next(error);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const query = noticeListQuerySchema.parse(req.query) as NoticeListQuery;
    const result = await listNotices(req.user!, query);

    res.json({
      success: true,
      data: result
    } satisfies ApiResponse<PaginatedResponse<unknown>>);
  } catch (error) {
    next(error);
  }
});

router.get('/:noticeId/read-receipts', requireRole('ADMIN', 'TEACHER'), async (req, res, next) => {
  try {
    const result = await getReadReceipts(req.user!, req.params.noticeId);

    res.json({
      success: true,
      data: result
    } satisfies ApiResponse<ReadReceiptItem[]>);
  } catch (error) {
    next(error);
  }
});

router.get('/:noticeId', async (req, res, next) => {
  try {
    const notice = await getNoticeDetail(req.user!, req.params.noticeId);

    res.json({
      success: true,
      data: notice
    } satisfies ApiResponse<NoticeDetail>);
  } catch (error) {
    next(error);
  }
});

router.patch('/:noticeId', requireRole('ADMIN', 'TEACHER'), async (req, res, next) => {
  try {
    const body = updateNoticeSchema.parse(req.body) as UpdateNoticeRequest;
    const notice = await updateNotice(req.user!, req.params.noticeId, body);

    res.json({
      success: true,
      data: notice
    } satisfies ApiResponse<NoticeDetail>);
  } catch (error) {
    next(error);
  }
});

router.delete('/:noticeId', requireRole('ADMIN', 'TEACHER'), async (req, res, next) => {
  try {
    await archiveNotice(req.user!, req.params.noticeId);

    res.json({
      success: true,
      data: { archived: true }
    } satisfies ApiResponse);
  } catch (error) {
    next(error);
  }
});

export default router;
