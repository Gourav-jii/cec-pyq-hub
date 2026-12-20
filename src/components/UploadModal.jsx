import React, { useState } from 'react';
import { X, Upload, FileCheck, AlertCircle, LogIn, ExternalLink } from 'lucide-react';
import { BRANCHES, YEARS } from '../data/initialData';

export default function UploadModal({
  currentUser,
  onClose,
  onOpenAuth,
  onUploadSuccess,
}) {
  const [branch, setBranch] = useState('cse');
  const [semester, setSemester] = useState(5);
  const [subjectName, setSubjectName] = useState('');
  const [subjectCode, setSubjectCode] = useState('');
  const [examType, setExamType] = useState('external');
  const [year, setYear] = useState(() => String(new Date().getFullYear()));
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [fileDataUrls, setFileDataUrls] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [isTooLarge, setIsTooLarge] = useState(false);

  const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB Cloudinary Free Tier Limit
  const MAX_IMAGES = 10;

  const readFileAsDataUrl = (file) =>
    new Promise((resolve) => {
      if (file.size <= 2 * 1024 * 1024) {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      } else {
        resolve(null);
      }
    });

  const handleFilesChange = async (fileList) => {
    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    const tooLargeFile = incoming.find((f) => f.size > MAX_FILE_SIZE);
    if (tooLargeFile) {
      setErrorMsg(
        `File "${tooLargeFile.name}" (${(tooLargeFile.size / (1024 * 1024)).toFixed(1)}MB) exceeds 10MB limit! Please compress karke upload karein.`
      );
      setIsTooLarge(true);
      return;
    }

    const hasPdf = incoming.some(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );

    if (hasPdf) {
      if (incoming.length > 1) {
        setErrorMsg('Ek sath sirf 1 PDF ya multiple Images upload kar sakte hain (PDF aur Image mix na karein).');
        setIsTooLarge(false);
        return;
      }
      const pdfFile = incoming[0];
      const dataUrl = await readFileAsDataUrl(pdfFile);
      setSelectedFiles([pdfFile]);
      setFileDataUrls(dataUrl ? [dataUrl] : []);
      setIsTooLarge(false);
      setErrorMsg('');
      return;
    }

    // Multiple images: append to existing images (if previous selection was a PDF, replace it)
    const prevImages = selectedFiles.filter(
      (f) => f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf')
    );
    const merged = [...prevImages];
    for (const file of incoming) {
      const exists = merged.some(
        (m) => m.name === file.name && m.size === file.size && m.lastModified === file.lastModified
      );
      if (!exists) merged.push(file);
    }

    if (merged.length > MAX_IMAGES) {
      setErrorMsg(`Ek sath maximum ${MAX_IMAGES} images hi upload kar sakte hain.`);
      setIsTooLarge(false);
      return;
    }

    const urls = await Promise.all(merged.map(readFileAsDataUrl));
    setSelectedFiles(merged);
    setFileDataUrls(urls.filter(Boolean));
    setIsTooLarge(false);
    setErrorMsg('');
  };

  const handleRemoveFile = async (indexToRemove) => {
    const remaining = selectedFiles.filter((_, idx) => idx !== indexToRemove);
    setSelectedFiles(remaining);
    const urls = await Promise.all(remaining.map(readFileAsDataUrl));
    setFileDataUrls(urls.filter(Boolean));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!subjectName.trim()) {
      setErrorMsg('Please enter Subject Name');
      return;
    }
    if (selectedFiles.length === 0 && fileDataUrls.length === 0) {
      setErrorMsg('Please select a PDF or Image file to upload');
      return;
    }

    const branchObj = BRANCHES.find((b) => b.id === branch);
    const primaryFile = selectedFiles[0];

    const newPaper = {
      id: `cec-pyq-${Date.now()}`,
      subjectName: subjectName.trim(),
      subjectCode: subjectCode.trim() || '',
      branch: branch,
      branchName: branchObj ? branchObj.name : branch.toUpperCase(),
      semester: Number(semester),
      examType: examType,
      year: String(year),
      uploaderName: currentUser?.name || 'CEC Student',
      uploaderEmail: currentUser?.email || '',
      createdAt: new Date().toISOString(),
      uploadedAt: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
      fileType: primaryFile?.type || 'application/pdf',
      fileDataUrl: fileDataUrls[0] || null,
      fileDataUrls: fileDataUrls,
      fileName: primaryFile?.name || `${subjectName.replace(/\s+/g, '_')}_${year}.pdf`,
    };

    onUploadSuccess(newPaper, selectedFiles);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div 
        className="modal-content" 
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3>Upload Question Paper (PYQ)</h3>
          <button className="close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          {!currentUser ? (
            <div style={{ textAlign: 'center', padding: '24px 8px' }}>
              <div style={{ width: 48, height: 48, borderRadius: '50%', background: '#dbeafe', color: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
                <LogIn size={24} />
              </div>
              <h4 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: 6 }}>
                Gmail Login Required
              </h4>
              <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: 20 }}>
                PYQ paper upload karne ke liye pehle apna Gmail account se login karein.
              </p>
              <button 
                className="btn btn-primary" 
                style={{ width: '100%', padding: '10px' }}
                onClick={onOpenAuth}
              >
                Sign In With Gmail
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              {errorMsg && (
                <div style={{ padding: '12px', background: '#fee2e2', border: '1px solid #fecaca', color: '#b91c1c', borderRadius: 8, marginBottom: 14, fontSize: '0.86rem' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                    <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2, color: '#dc2626' }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600 }}>{errorMsg}</div>
                      {isTooLarge && (
                        <div style={{ marginTop: 8 }}>
                          <a
                            href="https://www.ilovepdf.com/compress_pdf"
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                              background: '#dc2626',
                              color: '#ffffff',
                              padding: '6px 12px',
                              borderRadius: 6,
                              fontSize: '0.82rem',
                              fontWeight: 700,
                              textDecoration: 'none',
                              boxShadow: '0 1px 3px rgba(220,38,38,0.3)',
                            }}
                          >
                            <span>iLovePDF par Free Compress karein</span>
                            <ExternalLink size={13} />
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: 16 }}>
                Uploading as: <strong style={{ color: '#0f172a' }}>{currentUser.name}</strong> ({currentUser.email})
              </div>

              {/* Branch & Semester */}
              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Branch *</label>
                  <select 
                    className="form-select"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                  >
                    {BRANCHES.filter((b) => b.id !== 'all').map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Semester *</label>
                  <select 
                    className="form-select"
                    value={semester}
                    onChange={(e) => setSemester(Number(e.target.value))}
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>Semester {s}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Subject Name & Subject Code */}
              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Subject Name *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. DBMS, DAA, Thermodynamics"
                    value={subjectName}
                    onChange={(e) => setSubjectName(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Subject Code (Optional)</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. CS501"
                    value={subjectCode}
                    onChange={(e) => setSubjectCode(e.target.value)}
                  />
                </div>
              </div>

              {/* Exam Type & Year */}
              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Exam Type *</label>
                  <select 
                    className="form-select"
                    value={examType}
                    onChange={(e) => setExamType(e.target.value)}
                  >
                    <option value="internal-1">Internal 1</option>
                    <option value="internal-2">Internal 2</option>
                    <option value="external">External</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Exam Year *</label>
                  <select 
                    className="form-select"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                  >
                    {YEARS.filter((y) => y !== 'All Years').map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* File Upload */}
              <div className="form-group">
                <label className="form-label">Select Paper File (PDF or Multiple Images) *</label>
                <div 
                  className="file-upload-box"
                  onClick={() => document.getElementById('simple-file-picker').click()}
                >
                  <Upload size={28} color="#1d4ed8" style={{ margin: '0 auto 6px' }} />
                  <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#1e3a8a' }}>
                    {selectedFiles.length > 0 && selectedFiles[0]?.type?.startsWith('image/')
                      ? 'Click to add more images (or select multiple at once)'
                      : 'Click to choose PDF or multiple Images'}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                    Supports 1 PDF or up to 10 Images (JPG, PNG - Max 10MB each)
                  </div>
                  <input 
                    type="file" 
                    id="simple-file-picker" 
                    style={{ display: 'none' }} 
                    accept=".pdf,image/*"
                    multiple
                    onChange={(e) => {
                      handleFilesChange(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </div>

                {/* Dedicated iLovePDF Compress Banner */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                  padding: '9px 12px',
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  borderRadius: 8,
                  marginTop: 10,
                  fontSize: '0.82rem',
                }}>
                  <div style={{ color: '#1e40af', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontWeight: 600 }}>PDF 10MB se badi hai?</span>
                    <span style={{ color: '#64748b', fontSize: '0.78rem' }}>(Max limit 10MB)</span>
                  </div>
                  <a
                    href="https://www.ilovepdf.com/compress_pdf"
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      background: '#2563eb',
                      color: '#ffffff',
                      padding: '5px 12px',
                      borderRadius: 6,
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      textDecoration: 'none',
                      boxShadow: '0 1px 2px rgba(37,99,235,0.25)',
                    }}
                  >
                    <span>iLovePDF Compress Tool</span>
                    <ExternalLink size={13} />
                  </a>
                </div>

                {selectedFiles.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
                    {selectedFiles.map((file, idx) => (
                      <div
                        key={`${file.name}-${file.size}-${idx}`}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '8px 12px',
                          background: '#f1f5f9',
                          borderRadius: 8,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', fontWeight: 600, minWidth: 0 }}>
                          <FileCheck size={18} color="#10b981" style={{ flexShrink: 0 }} />
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {selectedFiles.length > 1 ? `Page ${idx + 1}: ` : ''}{file.name} ({(file.size / 1024).toFixed(0)} KB)
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveFile(idx)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0 }}
                          title="Remove file"
                        >
                          <X size={15} color="#64748b" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Buttons */}
              <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
                <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={onClose}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                  Upload Paper
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
