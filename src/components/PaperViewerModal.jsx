import React, { useState } from 'react';
import { X, Download, Printer, FileText, ZoomIn, ZoomOut, RotateCcw, AlertCircle, ExternalLink } from 'lucide-react';

export default function PaperViewerModal({ paper, onClose, onDownload }) {
  if (!paper) return null;

  const [zoom, setZoom] = useState(100);
  const [useIframe, setUseIframe] = useState(false);
  const [imgLoadError, setImgLoadError] = useState(false);

  const fileSource = paper.fileUrl || paper.fileDataUrl || '';
  const allSources =
    Array.isArray(paper.fileUrls) && paper.fileUrls.length > 0
      ? paper.fileUrls
      : Array.isArray(paper.fileDataUrls) && paper.fileDataUrls.length > 0
      ? paper.fileDataUrls
      : fileSource
      ? [fileSource]
      : [];

  const isCloudinary = fileSource.includes('cloudinary.com');
  const isPdf =
    paper.fileType === 'application/pdf' ||
    (paper.fileName && paper.fileName.toLowerCase().endsWith('.pdf')) ||
    fileSource.toLowerCase().includes('.pdf');

  // Cloudinary can render any PDF page seamlessly as crisp PNG
  const cloudinaryPngUrl = isCloudinary && isPdf
    ? fileSource.replace(/\.pdf(\?.*)?$/i, '.png')
    : null;

  const isImageUrl = (url) =>
    paper.fileType?.includes('image') ||
    Boolean(url.match(/\.(jpg|jpeg|png|webp|gif)(\?.*)?$/i)) ||
    url.startsWith('data:image/');

  const imageUrls = cloudinaryPngUrl
    ? [cloudinaryPngUrl]
    : allSources.filter(isImageUrl);

  // Determine primary preview URL
  const previewImageUrl = imageUrls[0] || null;

  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 25, 200));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 25, 60));
  const handleResetZoom = () => setZoom(100);

  const handleOpenAllInNewTab = () => {
    const safeTitle = String(paper.subjectName || 'Question Paper')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const imagesHtml = imageUrls
      .map(
        (url, idx) => `
        <div class="page">
          <div class="label">Page ${idx + 1} of ${imageUrls.length}</div>
          <img src="${url.replace(/"/g, '&quot;')}" alt="${safeTitle} - Page ${idx + 1}" />
        </div>`
      )
      .join('');

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle} (${imageUrls.length} Pages)</title>
  <style>
    body { margin: 0; padding: 20px 12px; background: #0f172a; color: #e2e8f0; font-family: system-ui, -apple-system, sans-serif; }
    h1 { text-align: center; font-size: 1.1rem; margin: 0 0 18px; color: #f8fafc; }
    .container { max-width: 920px; margin: 0 auto; display: flex; flex-direction: column; gap: 20px; align-items: center; }
    .page { width: 100%; text-align: center; }
    .label { font-size: 0.8rem; font-weight: 600; color: #94a3b8; margin-bottom: 8px; }
    img { max-width: 100%; height: auto; border-radius: 8px; background: #fff; box-shadow: 0 8px 30px rgba(0,0,0,0.5); }
  </style>
</head>
<body>
  <h1>${safeTitle}</h1>
  <div class="container">${imagesHtml}</div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html' });
    const blobUrl = URL.createObjectURL(blob);
    window.open(blobUrl, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  };

  return (
    <div className="modal-overlay viewer-overlay" onClick={onClose}>
      <div
        className="paper-viewer-modal-content"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="paper-viewer-header">
          <div style={{ minWidth: 0, flex: 1, paddingRight: 8 }}>
            <h3 style={{ margin: 0, fontWeight: 700, color: '#0f172a' }} title={paper.subjectName}>
              {paper.subjectName}
            </h3>
            <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {paper.branchName || paper.branch?.toUpperCase()} • Sem {paper.semester} • {paper.examType === 'internal-1' ? 'Internal 1' : paper.examType === 'internal-2' ? 'Internal 2' : 'External'} • {paper.year}
            </div>
            <div style={{ fontSize: '0.73rem', color: '#475569', marginTop: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              Uploaded by <strong>{paper.uploaderName || 'CEC Student'}</strong>
              {paper.uploaderEmail ? ` (${paper.uploaderEmail})` : ''}
              {paper.createdAt
                ? ` • ${new Date(paper.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`
                : paper.uploadedAt
                ? ` • ${paper.uploadedAt}`
                : ''}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <button
              className="btn btn-secondary btn-print-hide"
              style={{ padding: '6px 10px', fontSize: '0.82rem' }}
              onClick={() => window.print()}
              title="Print Paper"
            >
              <Printer size={15} />
              <span>Print</span>
            </button>

            <button
              className="btn btn-primary"
              style={{ padding: '7px 12px', fontSize: '0.84rem' }}
              onClick={() => onDownload(paper)}
              title="Download Paper"
            >
              <Download size={15} />
              <span>Download</span>
            </button>

            <button
              className="close-btn"
              onClick={onClose}
              title="Close Viewer"
              style={{ padding: 6, borderRadius: 6 }}
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="paper-viewer-body">
          {imageUrls.length > 0 && !useIframe && !imgLoadError ? (
            <div style={{ width: '100%', textAlign: 'center', margin: 'auto 0', display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center' }}>
              {imageUrls.map((imgSrc, idx) => (
                <div key={idx} style={{ width: '100%' }}>
                  {imageUrls.length > 1 && (
                    <div style={{ fontSize: '0.76rem', fontWeight: 600, color: '#cbd5e1', marginBottom: 6 }}>
                      Page {idx + 1} of {imageUrls.length}
                    </div>
                  )}
                  <img
                    src={imgSrc}
                    alt={`${paper.subjectName}${imageUrls.length > 1 ? ` - Page ${idx + 1}` : ''}`}
                    className="paper-viewer-doc-img"
                    onError={() => {
                      if (idx === 0) {
                        setImgLoadError(true);
                        setUseIframe(true);
                      }
                    }}
                    style={{
                      maxWidth: `${zoom}%`,
                      width: zoom === 100 ? '100%' : 'auto',
                      borderRadius: 8,
                      boxShadow: '0 8px 30px rgba(0,0,0,0.6)',
                      background: 'white',
                      display: 'inline-block',
                      transition: 'max-width 0.15s ease',
                    }}
                  />
                </div>
              ))}
            </div>
          ) : fileSource ? (
            <div style={{ width: '100%', height: '100%', minHeight: 480, display: 'flex', flexDirection: 'column' }}>
              {isCloudinary && isPdf && (
                <div
                  style={{
                    background: '#1e293b',
                    color: '#94a3b8',
                    padding: '8px 12px',
                    borderRadius: '8px 8px 0 0',
                    fontSize: '0.78rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <AlertCircle size={14} color="#38bdf8" />
                    <span>Native PDF Viewer</span>
                  </div>
                  {cloudinaryPngUrl && (
                    <button
                      onClick={() => setUseIframe(false)}
                      style={{
                        background: '#2563eb',
                        color: 'white',
                        border: 'none',
                        padding: '3px 8px',
                        borderRadius: 4,
                        fontSize: '0.72rem',
                        cursor: 'pointer',
                      }}
                    >
                      Document View
                    </button>
                  )}
                </div>
              )}
              <iframe
                src={fileSource}
                title="Paper Preview"
                style={{
                  width: '100%',
                  flex: 1,
                  minHeight: 450,
                  border: 'none',
                  borderRadius: isCloudinary && isPdf ? '0 0 8px 8px' : 8,
                  background: 'white',
                }}
              />
            </div>
          ) : (
            <div
              style={{
                background: 'white',
                padding: 30,
                borderRadius: 12,
                border: '1px solid #e2e8f0',
                textAlign: 'center',
                maxWidth: 420,
                margin: 'auto',
              }}
            >
              <FileText size={44} color="#1d4ed8" style={{ margin: '0 auto 12px' }} />
              <h4 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: 6, color: '#0f172a' }}>
                {paper.subjectName}
              </h4>
              <p style={{ color: '#64748b', marginBottom: 16, fontSize: '0.85rem' }}>
                Jharkhand University of Technology (JUT) Examination Paper • Chaibasa Engineering College
              </p>
              <button className="btn btn-primary" onClick={() => onDownload(paper)} style={{ width: '100%' }}>
                <Download size={15} />
                <span>Download Paper</span>
              </button>
            </div>
          )}
        </div>

        {/* Responsive Bottom Controls Bar */}
        <div className="paper-viewer-footer">
          {/* Zoom controls */}
          {previewImageUrl && !useIframe && (
            <div className="viewer-zoom-bar" style={{ display: 'flex', alignItems: 'center', background: '#334155', borderRadius: 8, padding: '2px 4px', gap: 2 }}>
              <button
                type="button"
                onClick={handleZoomOut}
                title="Zoom Out"
                style={{ border: 'none', background: 'transparent', padding: '6px 8px', cursor: 'pointer', borderRadius: 4, display: 'flex' }}
              >
                <ZoomOut size={15} color="#e2e8f0" />
              </button>
              <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#f8fafc', minWidth: 42, textAlign: 'center' }}>
                {zoom}%
              </span>
              <button
                type="button"
                onClick={handleZoomIn}
                title="Zoom In"
                style={{ border: 'none', background: 'transparent', padding: '6px 8px', cursor: 'pointer', borderRadius: 4, display: 'flex' }}
              >
                <ZoomIn size={15} color="#e2e8f0" />
              </button>
              <button
                type="button"
                onClick={handleResetZoom}
                title="Reset Zoom"
                style={{ border: 'none', background: 'transparent', padding: '6px 8px', cursor: 'pointer', borderRadius: 4, display: 'flex' }}
              >
                <RotateCcw size={13} color="#94a3b8" />
              </button>
            </div>
          )}

          {/* Quick External Actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {cloudinaryPngUrl && (
              <button
                onClick={() => setUseIframe(!useIframe)}
                style={{
                  background: 'rgba(255,255,255,0.08)',
                  color: '#cbd5e1',
                  border: '1px solid rgba(255,255,255,0.15)',
                  padding: '5px 10px',
                  borderRadius: 6,
                  fontSize: '0.75rem',
                  cursor: 'pointer',
                }}
              >
                {useIframe ? 'Switch to Document View' : 'PDF Reader View'}
              </button>
            )}
            {fileSource && (
              imageUrls.length > 1 ? (
                <button
                  type="button"
                  onClick={handleOpenAllInNewTab}
                  style={{
                    background: 'rgba(255,255,255,0.08)',
                    color: '#cbd5e1',
                    border: '1px solid rgba(255,255,255,0.15)',
                    padding: '5px 10px',
                    borderRadius: 6,
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <span>New Tab ({imageUrls.length} Pages)</span>
                  <ExternalLink size={12} />
                </button>
              ) : (
                <a
                  href={fileSource}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    background: 'rgba(255,255,255,0.08)',
                    color: '#cbd5e1',
                    border: '1px solid rgba(255,255,255,0.15)',
                    padding: '5px 10px',
                    borderRadius: 6,
                    fontSize: '0.75rem',
                    textDecoration: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <span>New Tab</span>
                  <ExternalLink size={12} />
                </a>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

