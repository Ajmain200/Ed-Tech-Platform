import { useState } from 'react'
import {
  createAssignmentFolder,
  downloadSubmissionFile,
  submitAssignmentFile,
} from '../../api/classroomApi.js'

function AssignmentCard({ assignment, classroomId, isTeacher, onRefresh }) {
  const [note, setNote] = useState('')
  const [file, setFile] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const mySubmission = !isTeacher ? assignment.submissions[0] : null

  async function handleSubmitWork(event) {
    event.preventDefault()
    if (!file) {
      setError('Please select a file to submit.')
      return
    }
    setError('')
    setSuccess('')
    setSubmitting(true)
    try {
      await submitAssignmentFile(classroomId, assignment.id, { note, file })
      setSuccess('Assignment submitted!')
      setNote('')
      setFile(null)
      event.target.reset()
      await onRefresh()
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDownload(sub) {
    setError('')
    try {
      await downloadSubmissionFile(classroomId, sub.id, sub.original_filename)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <article className="panel-card assignment-card">
      <div className="assignment-header">
        <div>
          <span className="track-badge">Assignment Folder</span>
          <h3>📂 {assignment.title}</h3>
        </div>
        <span className="count-pill">
          {assignment.submission_count}{' '}
          {assignment.submission_count === 1 ? 'submission' : 'submissions'}
        </span>
      </div>

      {assignment.instructions && (
        <p className="discussion-body">{assignment.instructions}</p>
      )}
      {assignment.due_date && (
        <p className="meta-line">
          Due: {new Date(assignment.due_date).toLocaleString()}
        </p>
      )}

      {!isTeacher && (
        <form className="stack-form" onSubmit={handleSubmitWork}>
          {mySubmission && (
            <div className="form-message success">
              <strong>Submitted: {mySubmission.original_filename}</strong>
              <span>
                {new Date(mySubmission.submitted_at).toLocaleString()}
                {mySubmission.note ? ` · "${mySubmission.note}"` : ''}
              </span>
              <button
                type="button"
                className="track-link"
                onClick={() => handleDownload(mySubmission)}
              >
                Download my submission
              </button>
            </div>
          )}

          <input
            type="text"
            placeholder="Optional note for your teacher..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="inline-row">
            <input
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              required
            />
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting
                ? 'Submitting...'
                : mySubmission
                  ? 'Resubmit Assignment'
                  : 'Submit Assignment'}
            </button>
          </div>
          {error && <p className="form-message error">{error}</p>}
          {success && <p className="form-message success">{success}</p>}
        </form>
      )}

      {isTeacher && (
        <div className="submissions-box">
          <h4>Student Submissions</h4>
          {error && <p className="form-message error">{error}</p>}
          {assignment.submissions.length === 0 ? (
            <p className="muted-text">No students have submitted yet.</p>
          ) : (
            <ul className="file-list">
              {assignment.submissions.map((sub) => (
                <li key={sub.id} className="file-row">
                  <div>
                    <strong>
                      {sub.student_name} ({sub.student_email})
                    </strong>
                    <span className="meta-line">
                      File: {sub.original_filename} ·{' '}
                      {new Date(sub.submitted_at).toLocaleString()}
                      {sub.note ? ` · Note: "${sub.note}"` : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => handleDownload(sub)}
                  >
                    Download
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </article>
  )
}

export default function AssignmentsSection({
  classroomId,
  isTeacher,
  assignments,
  onRefresh,
}) {
  const [title, setTitle] = useState('')
  const [instructions, setInstructions] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')

  async function handleCreateFolder(event) {
    event.preventDefault()
    if (!title.trim()) return
    setError('')
    setCreating(true)
    try {
      await createAssignmentFolder(classroomId, {
        title: title.trim(),
        instructions: instructions.trim(),
        dueDate: dueDate ? new Date(dueDate).toISOString() : null,
      })
      setTitle('')
      setInstructions('')
      setDueDate('')
      await onRefresh()
    } catch (err) {
      setError(err.message)
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="classroom-section">
      {isTeacher && (
        <form className="panel-card stack-form" onSubmit={handleCreateFolder}>
          <h3>Create Assignment Folder</h3>
          <input
            type="text"
            placeholder="Assignment title (e.g. Lab 1: Build a FastAPI Router)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <textarea
            rows={2}
            placeholder="Instructions for students..."
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
          />
          <label className="field">
            <span>Optional Due Date</span>
            <input
              type="datetime-local"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </label>
          {error && <p className="form-message error">{error}</p>}
          <button type="submit" className="btn btn-primary" disabled={creating}>
            {creating ? 'Creating...' : 'Create Assignment Folder'}
          </button>
        </form>
      )}

      {assignments.length === 0 ? (
        <div className="panel-card">
          <p className="muted-text">
            {isTeacher
              ? 'No assignment folders yet. Create one above for students to submit work.'
              : 'No assignment folders have been created yet.'}
          </p>
        </div>
      ) : (
        <div className="stack-list">
          {assignments.map((assignment) => (
            <AssignmentCard
              key={assignment.id}
              assignment={assignment}
              classroomId={classroomId}
              isTeacher={isTeacher}
              onRefresh={onRefresh}
            />
          ))}
        </div>
      )}
    </div>
  )
}
