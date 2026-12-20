import React from 'react';
import { Eye, Download, Trash2, Calendar, Clock, Mail } from 'lucide-react';
import { BRANCHES } from '../data/initialData';

function formatUploadDateTime(paper) {
  if (paper.createdAt) {
    const date = new Date(paper.createdAt);
    if (!Number.isNaN(date.getTime())) {
      const datePart = date.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      const timePart = date.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      });
      return `${datePart} • ${timePart}`;
    }
  }
  return paper.uploadedAt || 'Recent';
}

export default function PaperCard({
  paper,
  currentUser,
  onView,
  onDownload,
  onDelete,
}) {
  const branchObj = BRANCHES.find((b) => b.id === paper.branch) || {
    short: paper.branch?.toUpperCase(),
  };

  const isOwner = currentUser && (currentUser.email === paper.uploaderEmail || currentUser.name === paper.uploaderName);
  const uploaderName = paper.uploaderName || 'CEC Student';
  const uploaderInitial = uploaderName.charAt(0).toUpperCase();
  const formattedDate = formatUploadDateTime(paper);

  return (
    <div className="simple-card">
      <div>
        {/* Badges */}
        <div className="card-badges">
          <span className="tag-branch">{branchObj.short}</span>
          <span className="tag-sem">Semester {paper.semester}</span>
          <span className="tag-year">
            <Calendar size={12} style={{ marginRight: 3, verticalAlign: -1 }} />
            {paper.year}
          </span>
          <span className="tag-sem">
            {paper.examType === 'internal-1'
              ? 'Internal 1'
              : paper.examType === 'internal-2'
              ? 'Internal 2'
              : paper.examType === 'mid-sem'
              ? 'Internal 1'
              : 'External'}
          </span>
          {(paper.fileUrls?.length > 1 || paper.fileDataUrls?.length > 1) && (
            <span className="tag-sem">
              {paper.fileUrls?.length || paper.fileDataUrls?.length} Pages
            </span>
          )}
        </div>

        {/* Title */}
        <h3 className="card-subject">{paper.subjectName}</h3>
        {paper.subjectCode && (
          <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: 8, fontWeight: 600 }}>
            Code: {paper.subjectCode}
          </div>
        )}

        {/* Uploader & Date Box */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '8px 10px',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: 10,
            marginBottom: 14,
            marginTop: 6,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
            <div
              style={{
                width: 30,
                height: 30,
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #2563eb, #4f46e5)',
                color: '#ffffff',
                fontSize: '0.78rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                boxShadow: '0 2px 6px rgba(37, 99, 235, 0.25)',
              }}
            >
              {uploaderInitial}
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  color: '#0f172a',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
                title={uploaderName}
              >
                {uploaderName}
              </div>
              {paper.uploaderEmail && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: '0.72rem',
                    color: '#64748b',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                  title={paper.uploaderEmail}
                >
                  <Mail size={11} style={{ flexShrink: 0, color: '#2563eb' }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {paper.uploaderEmail}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              fontSize: '0.7rem',
              fontWeight: 600,
              color: '#475569',
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              padding: '4px 8px',
              borderRadius: 999,
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
            title={`Uploaded on ${formattedDate}`}
          >
            <Clock size={11} color="#2563eb" />
            <span>{formattedDate}</span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="card-actions">
        <button 
          className="btn btn-primary" 
          style={{ flex: 1, padding: '7px 12px' }}
          onClick={() => onView(paper)}
        >
          <Eye size={15} />
          <span>View</span>
        </button>

        <button 
          className="btn btn-secondary" 
          style={{ padding: '7px 12px' }}
          onClick={() => onDownload(paper)}
          title="Download PDF"
        >
          <Download size={15} />
          <span>Download</span>
        </button>

        {isOwner && (
          <button 
            className="btn btn-danger" 
            style={{ padding: '7px 10px' }}
            onClick={() => onDelete(paper.id)}
            title="Delete this paper"
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>
    </div>
  );
}
