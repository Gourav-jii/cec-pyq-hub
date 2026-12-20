import express from 'express';
import multer from 'multer';
import cloudinary from '../config/cloudinary.js';
import { Paper } from '../models/Paper.js';

const router = express.Router();

// Configure multer (memory storage for stream upload to Cloudinary)
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB limit
});

// Helper: Stream buffer to Cloudinary
function uploadStreamToCloudinary(buffer, fileName) {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: 'cec_pyq_hub',
        resource_type: 'auto',
        public_id: `${Date.now()}_${fileName ? fileName.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_') : 'paper'}`,
      },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      }
    );
    uploadStream.end(buffer);
  });
}

// 0. GET /api/papers/cloudinary-sign - Direct Cloudinary upload signature (Bypasses Vercel 4.5MB limit)
router.get('/cloudinary-sign', (req, res) => {
  try {
    const timestamp = Math.round(new Date().getTime() / 1000);
    const folder = 'cec_pyq_hub';
    const signature = cloudinary.utils.api_sign_request(
      { folder, timestamp },
      process.env.CLOUDINARY_API_SECRET
    );

    res.json({
      success: true,
      signature,
      timestamp,
      folder,
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
      apiKey: process.env.CLOUDINARY_API_KEY,
    });
  } catch (error) {
    console.error('Signature error:', error);
    res.status(500).json({ success: false, message: 'Failed to generate upload signature' });
  }
});

// 1. POST /api/papers/save-metadata - Save metadata after direct-to-cloud upload
router.post('/save-metadata', async (req, res) => {
  try {
    const {
      subjectName,
      subjectCode,
      branch,
      branchName,
      semester,
      examType,
      year,
      fileUrl,
      fileUrls,
      cloudinaryPublicId,
      cloudinaryPublicIds,
      fileName,
      fileType,
      fileSize,
      uploaderName,
      uploaderEmail,
    } = req.body;

    const normalizedUrls = Array.isArray(fileUrls) && fileUrls.length > 0
      ? fileUrls
      : fileUrl
      ? [fileUrl]
      : [];

    if (!subjectName || !branch || !semester || !year || normalizedUrls.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Missing required paper fields or fileUrl',
      });
    }

    const normalizedPublicIds = Array.isArray(cloudinaryPublicIds) && cloudinaryPublicIds.length > 0
      ? cloudinaryPublicIds
      : cloudinaryPublicId
      ? [cloudinaryPublicId]
      : [];

    const newPaper = await Paper.create({
      subjectName,
      subjectCode: subjectCode || '',
      branch,
      branchName: branchName || branch.toUpperCase(),
      semester: Number(semester),
      examType: examType || 'external',
      year,
      fileUrl: normalizedUrls[0],
      fileUrls: normalizedUrls,
      cloudinaryPublicId: normalizedPublicIds[0] || '',
      cloudinaryPublicIds: normalizedPublicIds,
      fileName: fileName || `${subjectName}_${year}.pdf`,
      fileType: fileType || 'application/pdf',
      fileSize: fileSize || 0,
      uploaderName: uploaderName || 'CEC Student',
      uploaderEmail: uploaderEmail || '',
    });

    res.status(201).json({
      success: true,
      message: 'Paper saved to MongoDB Atlas successfully!',
      paper: newPaper,
    });
  } catch (error) {
    console.error('Error saving metadata:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to save paper metadata' });
  }
});

// 2. GET /api/papers - Get all papers from MongoDB
router.get('/', async (req, res) => {
  try {
    const papers = await Paper.find().sort({ createdAt: -1 });
    res.json({ success: true, count: papers.length, papers });
  } catch (error) {
    console.error('Error fetching papers:', error);
    res.status(500).json({ success: false, message: 'Server error while fetching papers' });
  }
});


// 2. POST /api/papers/upload - Upload file(s) to Cloudinary & save metadata in MongoDB
router.post(
  '/upload',
  upload.fields([
    { name: 'file', maxCount: 1 },
    { name: 'files', maxCount: 10 },
  ]),
  async (req, res) => {
    try {
      const {
        subjectName,
        subjectCode,
        branch,
        branchName,
        semester,
        examType,
        year,
        uploaderName,
        uploaderEmail,
      } = req.body;

      if (!subjectName || !branch || !semester || !year) {
        return res.status(400).json({
          success: false,
          message: 'Subject Name, Branch, Semester, and Year are required fields',
        });
      }

      const uploadedUrls = [];
      const uploadedPublicIds = [];
      let fileName = '';
      let fileType = 'application/pdf';
      let fileSize = 0;

      const hasCloudinary = Boolean(
        process.env.CLOUDINARY_CLOUD_NAME &&
        process.env.CLOUDINARY_API_KEY &&
        process.env.CLOUDINARY_API_SECRET
      );

      const reqFiles = [
        ...(req.files?.files || []),
        ...(req.files?.file || []),
      ];

      if (reqFiles.length > 0) {
        fileName = reqFiles[0].originalname;
        fileType = reqFiles[0].mimetype;
        fileSize = reqFiles.reduce((sum, f) => sum + f.size, 0);

        for (const f of reqFiles) {
          if (hasCloudinary) {
            const cloudinaryResult = await uploadStreamToCloudinary(f.buffer, f.originalname);
            uploadedUrls.push(cloudinaryResult.secure_url);
            uploadedPublicIds.push(cloudinaryResult.public_id);
          } else {
            uploadedUrls.push(`data:${f.mimetype};base64,${f.buffer.toString('base64')}`);
          }
        }
      } else if (req.body.fileDataUrls || req.body.fileDataUrl) {
        let dataUrls = [];
        if (req.body.fileDataUrls) {
          dataUrls = Array.isArray(req.body.fileDataUrls)
            ? req.body.fileDataUrls
            : JSON.parse(req.body.fileDataUrls);
        } else if (req.body.fileDataUrl) {
          dataUrls = [req.body.fileDataUrl];
        }

        for (const dataUrl of dataUrls) {
          if (hasCloudinary) {
            const uploadRes = await cloudinary.uploader.upload(dataUrl, {
              folder: 'cec_pyq_hub',
              resource_type: 'auto',
            });
            uploadedUrls.push(uploadRes.secure_url);
            uploadedPublicIds.push(uploadRes.public_id);
          } else {
            uploadedUrls.push(dataUrl);
          }
        }

        fileName = req.body.fileName || `${subjectName.replace(/\s+/g, '_')}_${year}.pdf`;
        fileType = req.body.fileType || 'application/pdf';
      } else {
        return res.status(400).json({
          success: false,
          message: 'PDF or Image file is required for question paper upload',
        });
      }

      // Save paper metadata to MongoDB
      const newPaper = await Paper.create({
        subjectName,
        subjectCode: subjectCode || '',
        branch,
        branchName: branchName || branch.toUpperCase(),
        semester: Number(semester),
        examType: examType || 'external',
        year,
        fileUrl: uploadedUrls[0],
        fileUrls: uploadedUrls,
        cloudinaryPublicId: uploadedPublicIds[0] || '',
        cloudinaryPublicIds: uploadedPublicIds,
        fileName,
        fileType,
        fileSize,
        uploaderName: uploaderName || 'CEC Student',
        uploaderEmail: uploaderEmail || '',
      });

      res.status(201).json({
        success: true,
        message: 'Paper uploaded to Cloudinary & saved in MongoDB successfully!',
        paper: newPaper,
      });
    } catch (error) {
      console.error('Error uploading paper:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Failed to upload paper to Cloudinary/MongoDB',
      });
    }
  }
);

// 3. DELETE /api/papers/:id - Delete paper from MongoDB & Cloudinary
router.delete('/:id', async (req, res) => {
  try {
    const paper = await Paper.findById(req.params.id);
    if (!paper) {
      return res.status(404).json({ success: false, message: 'Question paper not found' });
    }

    // Remove from Cloudinary if public IDs exist
    const publicIds = Array.from(
      new Set([
        ...(Array.isArray(paper.cloudinaryPublicIds) ? paper.cloudinaryPublicIds : []),
        ...(paper.cloudinaryPublicId ? [paper.cloudinaryPublicId] : []),
      ])
    );
    for (const pubId of publicIds) {
      try {
        await cloudinary.uploader.destroy(pubId);
      } catch (cErr) {
        console.warn('Cloudinary destroy error (non-fatal):', cErr.message);
      }
    }

    await paper.deleteOne();
    res.json({ success: true, message: 'Paper deleted successfully' });
  } catch (error) {
    console.error('Error deleting paper:', error);
    res.status(500).json({ success: false, message: 'Failed to delete paper' });
  }
});

// 4. GET /api/papers/:id/download - Reliable download proxy for PDFs & images
router.get('/:id/download', async (req, res) => {
  try {
    const paper = await Paper.findById(req.params.id);
    if (!paper) {
      return res.status(404).json({ success: false, message: 'Question paper not found' });
    }

    const pageIndex = Math.max(0, Number(req.query.page) || 0);
    const targetUrl =
      (Array.isArray(paper.fileUrls) && paper.fileUrls[pageIndex]) ||
      paper.fileUrl;

    const baseSafeFilename = (paper.fileName || `${paper.subjectName}_${paper.year}.pdf`).replace(/[^a-zA-Z0-9._-]/g, '_');
    const safeFilename =
      pageIndex > 0
        ? baseSafeFilename.replace(/(\.[^.]+)?$/, `_page${pageIndex + 1}$1`)
        : baseSafeFilename;

    // Case 1: Base64 data URL
    if (targetUrl && targetUrl.startsWith('data:')) {
      const matches = targetUrl.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
      if (matches && matches.length === 3) {
        const buffer = Buffer.from(matches[2], 'base64');
        res.setHeader('Content-Type', matches[1]);
        res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
        return res.send(buffer);
      }
    }

    // Case 2: Remote / Cloudinary URL
    if (targetUrl) {
      let fileRes = await fetch(targetUrl);

      // If Cloudinary 401s (restricted delivery for raw PDF), fallback to rendered PNG
      if (!fileRes.ok && targetUrl.match(/\.pdf$/i)) {
        const pngUrl = targetUrl.replace(/\.pdf$/i, '.png');
        fileRes = await fetch(pngUrl);
        if (fileRes.ok) {
          const arrayBuffer = await fileRes.arrayBuffer();
          const pngFilename = safeFilename.replace(/\.pdf$/i, '.png');
          res.setHeader('Content-Type', 'image/png');
          res.setHeader('Content-Disposition', `attachment; filename="${pngFilename}"`);
          return res.send(Buffer.from(arrayBuffer));
        }
      }

      if (fileRes.ok) {
        const arrayBuffer = await fileRes.arrayBuffer();
        res.setHeader('Content-Type', fileRes.headers.get('content-type') || 'application/octet-stream');
        res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
        return res.send(Buffer.from(arrayBuffer));
      }
    }

    // Fallback: Text info file
    const content = `CEC PYQ HUB - CHAIBASA ENGINEERING COLLEGE\nSubject: ${paper.subjectName}\nBranch: ${paper.branchName}\nSemester: ${paper.semester}\nYear: ${paper.year}\nUploaded by: ${paper.uploaderName}`;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${paper.subjectName}_info.txt"`);
    res.send(content);
  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({ success: false, message: 'Failed to download paper file' });
  }
});

export default router;

