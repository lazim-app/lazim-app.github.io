import React, { useEffect, useState } from 'react';
import { Star, CheckCircle2 } from 'lucide-react';

export default function ReviewPanel({ existingReview, onSubmit }) {
  const [rating, setRating] = useState(existingReview?.rating || 5);
  const [comment, setComment] = useState(existingReview?.comment || '');
  const [editing, setEditing] = useState(!existingReview);

  useEffect(() => {
    if (existingReview) {
      setRating(existingReview.rating || 5);
      setComment(existingReview.comment || '');
      setEditing(false);
    } else {
      setEditing(true);
    }
  }, [existingReview?.id, existingReview?.updated_at]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const ok = await onSubmit({ rating, comment });
    if (ok) setEditing(false);
  };

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <h3 style={{ margin: 0, fontSize: 16.5, display: 'flex', alignItems: 'center', gap: 7 }}>
          <Star size={17} color="#F59E0B" fill="#F59E0B" /> Hizmet Sonu Puanlama &amp; Yorum
        </h3>
        {existingReview && !editing && (
          <button type="button" className="btn btn-sm" onClick={() => setEditing(true)}>Yorumu Düzenle</button>
        )}
      </div>

      {existingReview && !editing ? (
        <div style={{ padding: 12, borderRadius: 12, background: '#F0FDF4', border: '1px solid #BBF7D0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
            <span className="badge ok"><CheckCircle2 size={12} /> Değerlendirmeniz Yayınlandı</span>
            <strong style={{ color: '#D97706', fontSize: 14 }}>{'★'.repeat(existingReview.rating)} ({existingReview.rating}/5)</strong>
          </div>
          <p style={{ margin: '6px 0 0', fontSize: 13.5, color: 'var(--ink)' }}>“{existingReview.comment}”</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
            {[1, 2, 3, 4, 5].map(n => (
              <button key={n} type="button" className={`btn btn-sm ${rating >= n ? 'btn-brand' : ''}`} onClick={() => setRating(n)}>
                ★ {n}
              </button>
            ))}
          </div>
          <div className="field">
            <textarea
              rows={2}
              required
              placeholder="Hizmet verenin hızı, işçiliği ve iletişimi nasıldı?"
              value={comment}
              onChange={e => setComment(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-ok btn-sm">
            {existingReview ? 'Değerlendirmeyi Güncelle' : 'Puan & Yorumu Yayınla'}
          </button>
        </form>
      )}
    </div>
  );
}
