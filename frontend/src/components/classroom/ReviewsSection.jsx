import { useState } from 'react'
import { submitTeacherReview } from '../../api/classroomApi.js'

export default function ReviewsSection({
  classroomId,
  isTeacher,
  reviewSummary,
  onRefresh,
}) {
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSuccess('')
    setSubmitting(true)
    try {
      await submitTeacherReview(classroomId, { rating: Number(rating), comment })
      setSuccess('Your teacher review has been saved.')
      setComment('')
      await onRefresh()
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="classroom-section">
      <div className="panel-card review-summary">
        <div>
          <span className="track-badge">Teacher Reviews</span>
          <h3>{reviewSummary.teacher_name}</h3>
        </div>
        <div className="rating-box">
          <strong>
            {reviewSummary.average_rating !== null
              ? `★ ${reviewSummary.average_rating} / 5`
              : 'No ratings yet'}
          </strong>
          <span>
            {reviewSummary.review_count}{' '}
            {reviewSummary.review_count === 1 ? 'review' : 'reviews'}
          </span>
        </div>
      </div>

      {!isTeacher && (
        <form className="panel-card stack-form" onSubmit={handleSubmit}>
          <h3>Rate & Review Your Teacher</h3>
          <label className="field">
            <span>Rating</span>
            <select value={rating} onChange={(e) => setRating(Number(e.target.value))}>
              <option value={5}>★★★★★ (5 - Excellent)</option>
              <option value={4}>★★★★☆ (4 - Very Good)</option>
              <option value={3}>★★★☆☆ (3 - Good)</option>
              <option value={2}>★★☆☆☆ (2 - Fair)</option>
              <option value={1}>★☆☆☆☆ (1 - Needs Improvement)</option>
            </select>
          </label>
          <textarea
            rows={3}
            placeholder="Write feedback on teaching clarity, materials, and support..."
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
          {error && <p className="form-message error">{error}</p>}
          {success && <p className="form-message success">{success}</p>}
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Saving...' : 'Submit Review'}
          </button>
        </form>
      )}

      <div className="stack-list">
        {reviewSummary.reviews.length === 0 ? (
          <div className="panel-card">
            <p className="muted-text">No student reviews yet.</p>
          </div>
        ) : (
          reviewSummary.reviews.map((rev) => (
            <article key={rev.id} className="panel-card">
              <div className="comment-meta">
                <strong>{rev.student_name}</strong>
                <span className="role-pill">{'★'.repeat(rev.rating)}</span>
                <span>· {new Date(rev.updated_at).toLocaleDateString()}</span>
              </div>
              {rev.comment && <p className="discussion-body">{rev.comment}</p>}
            </article>
          ))
        )}
      </div>
    </div>
  )
}
