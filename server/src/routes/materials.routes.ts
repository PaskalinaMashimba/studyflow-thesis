import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { uploadMaterial } from '../middleware/upload.js';
import { cleanExtractedText, countWords, extractDocumentText } from '../services/pdfExtractor.js';

export const materialsRouter = Router();
materialsRouter.use(requireAuth);

const materialMetaSchema = z.object({
  courseId: z.coerce.number().int().positive('Course workspace is required'),
  title: z.string().trim().min(2, 'Material title must be at least 2 characters').max(180),
  authorName: z.string().trim().min(2, 'Author/Lecturer attribution is required').max(120),
  sourceReference: z.string().trim().min(2, 'Source reference is required').max(200),
  pastedText: z.string().optional(),
});

materialsRouter.get('/', async (req, res, next) => {
  try {
    const courseId = req.query.courseId ? Number(req.query.courseId) : null;
    const params: unknown[] = [req.user!.id];
    let filterSql = '';
    if (courseId && Number.isInteger(courseId)) {
      params.push(courseId);
      filterSql = `AND m.course_id = $${params.length}`;
    }

    const result = await query<{
      id: string;
      course_id: string;
      course_name: string;
      title: string;
      author_name: string;
      source_reference: string;
      file_name: string;
      file_size_bytes: string;
      page_count: number;
      word_count: number;
      created_at: string;
      summary_count: string;
      quiz_count: string;
    }>(
      `SELECT m.id, m.course_id, c.name AS course_name, m.title, m.author_name, m.source_reference,
              m.file_name, m.file_size_bytes, m.page_count, m.word_count, m.created_at,
              (SELECT COUNT(*) FROM summaries s WHERE s.material_id = m.id) AS summary_count,
              (SELECT COUNT(*) FROM quizzes q WHERE q.material_id = m.id) AS quiz_count
       FROM materials m
       JOIN courses c ON c.id = m.course_id
       WHERE m.user_id = $1 ${filterSql}
       ORDER BY m.created_at DESC`,
      params
    );

    res.json({
      materials: result.rows.map((m) => ({
        id: Number(m.id),
        courseId: Number(m.course_id),
        courseName: m.course_name,
        title: m.title,
        authorName: m.author_name,
        sourceReference: m.source_reference,
        fileName: m.file_name,
        fileSizeBytes: Number(m.file_size_bytes),
        pageCount: m.page_count,
        wordCount: m.word_count,
        summaryCount: Number(m.summary_count),
        quizCount: Number(m.quiz_count),
        createdAt: m.created_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

materialsRouter.post('/upload', uploadMaterial.single('file'), async (req, res, next) => {
  try {
    const body = materialMetaSchema.parse(req.body);

    // Ensure the course belongs to this student
    const courseCheck = await query('SELECT id FROM courses WHERE id = $1 AND user_id = $2', [
      body.courseId,
      req.user!.id,
    ]);
    if (courseCheck.rows.length === 0) {
      throw new AppError(404, 'Selected course workspace does not exist.');
    }

    let extractedText = '';
    let pageCount = 1;
    let wordCount = 0;
    let fileName = 'pasted-notes.txt';
    let fileMimeType = 'text/plain';
    let fileSizeBytes = 0;

    if (req.file) {
      try {
        const extracted = await extractDocumentText(
          req.file.buffer,
          req.file.originalname,
          req.file.mimetype
        );
        extractedText = extracted.text;
        pageCount = extracted.pageCount;
        wordCount = extracted.wordCount;
        fileName = req.file.originalname;
        fileMimeType = req.file.mimetype || 'application/pdf';
        fileSizeBytes = req.file.size;
      } catch (err) {
        throw new AppError(422, err instanceof Error ? err.message : 'Failed to extract text from file.');
      }
    } else if (body.pastedText && body.pastedText.trim().length >= 30) {
      extractedText = cleanExtractedText(body.pastedText);
      wordCount = countWords(extractedText);
      pageCount = Math.max(1, Math.ceil(wordCount / 350));
      fileSizeBytes = Buffer.byteLength(extractedText, 'utf-8');
    } else {
      throw new AppError(400, 'Upload a PDF/TXT/MD file or paste at least 30 characters of lecture notes.');
    }

    const inserted = await query<{
      id: string;
      course_id: string;
      title: string;
      author_name: string;
      source_reference: string;
      file_name: string;
      file_size_bytes: string;
      page_count: number;
      word_count: number;
      created_at: string;
    }>(
      `INSERT INTO materials
         (user_id, course_id, title, author_name, source_reference, file_name,
          file_mime_type, file_size_bytes, page_count, word_count, extracted_text, privacy_scope)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'private')
       RETURNING id, course_id, title, author_name, source_reference, file_name,
                 file_size_bytes, page_count, word_count, created_at`,
      [
        req.user!.id,
        body.courseId,
        body.title,
        body.authorName,
        body.sourceReference,
        fileName,
        fileMimeType,
        fileSizeBytes,
        pageCount,
        wordCount,
        extractedText,
      ]
    );

    const row = inserted.rows[0];
    res.status(201).json({
      material: {
        id: Number(row.id),
        courseId: Number(row.course_id),
        title: row.title,
        authorName: row.author_name,
        sourceReference: row.source_reference,
        fileName: row.file_name,
        fileSizeBytes: Number(row.file_size_bytes),
        pageCount: row.page_count,
        wordCount: row.word_count,
        createdAt: row.created_at,
      },
    });
  } catch (err) {
    next(err);
  }
});

materialsRouter.get('/:id', async (req, res, next) => {
  try {
    const materialId = Number(req.params.id);
    if (!Number.isInteger(materialId) || materialId <= 0) {
      throw new AppError(400, 'Invalid material ID.');
    }

    const matRes = await query<{
      id: string;
      course_id: string;
      course_name: string;
      title: string;
      author_name: string;
      source_reference: string;
      file_name: string;
      file_mime_type: string;
      file_size_bytes: string;
      page_count: number;
      word_count: number;
      extracted_text: string;
      privacy_scope: string;
      created_at: string;
    }>(
      `SELECT m.*, c.name AS course_name
       FROM materials m
       JOIN courses c ON c.id = m.course_id
       WHERE m.id = $1 AND m.user_id = $2`,
      [materialId, req.user!.id]
    );

    const mat = matRes.rows[0];
    if (!mat) {
      throw new AppError(404, 'Study material not found.');
    }

    const [summariesRes, quizzesRes] = await Promise.all([
      query<{
        id: string;
        title: string;
        overview: string;
        key_concepts: unknown;
        sections: unknown;
        study_tips: unknown;
        provider: string;
        model_name: string;
        chunk_count: number;
        processing_ms: number;
        created_at: string;
      }>(
        `SELECT id, title, overview, key_concepts, sections, study_tips,
                provider, model_name, chunk_count, processing_ms, created_at
         FROM summaries
         WHERE material_id = $1 AND user_id = $2
         ORDER BY created_at DESC`,
        [materialId, req.user!.id]
      ),
      query<{
        id: string;
        title: string;
        source: string;
        provider: string;
        difficulty: string;
        created_at: string;
        question_count: string;
      }>(
        `SELECT q.id, q.title, q.source, q.provider, q.difficulty, q.created_at,
                (SELECT COUNT(*) FROM questions qs WHERE qs.quiz_id = q.id) AS question_count
         FROM quizzes q
         WHERE q.material_id = $1 AND q.user_id = $2
         ORDER BY q.created_at DESC`,
        [materialId, req.user!.id]
      ),
    ]);

    res.json({
      material: {
        id: Number(mat.id),
        courseId: Number(mat.course_id),
        courseName: mat.course_name,
        title: mat.title,
        authorName: mat.author_name,
        sourceReference: mat.source_reference,
        fileName: mat.file_name,
        fileMimeType: mat.file_mime_type,
        fileSizeBytes: Number(mat.file_size_bytes),
        pageCount: mat.page_count,
        wordCount: mat.word_count,
        extractedText: mat.extracted_text,
        privacyScope: mat.privacy_scope,
        createdAt: mat.created_at,
      },
      summaries: summariesRes.rows.map((s) => ({
        id: Number(s.id),
        title: s.title,
        overview: s.overview,
        keyConcepts: s.key_concepts,
        sections: s.sections,
        studyTips: s.study_tips,
        provider: s.provider,
        modelName: s.model_name,
        chunkCount: s.chunk_count,
        processingMs: s.processing_ms,
        createdAt: s.created_at,
      })),
      quizzes: quizzesRes.rows.map((q) => ({
        id: Number(q.id),
        title: q.title,
        source: q.source,
        provider: q.provider,
        difficulty: q.difficulty,
        questionCount: Number(q.question_count),
        createdAt: q.created_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Teachers' Rights & Privacy Guarantee (Slide 9):
 * Deleting a material immediately cascades to remove all generated summaries,
 * quizzes, questions, and quiz attempts derived from it.
 */
materialsRouter.delete('/:id', async (req, res, next) => {
  try {
    const materialId = Number(req.params.id);
    const deleted = await query('DELETE FROM materials WHERE id = $1 AND user_id = $2 RETURNING id, title', [
      materialId,
      req.user!.id,
    ]);
    if (deleted.rows.length === 0) {
      throw new AppError(404, 'Study material not found.');
    }
    res.json({
      message: `Material "${deleted.rows[0].title}" and all generated summaries and quizzes have been permanently deleted.`,
    });
  } catch (err) {
    next(err);
  }
});
