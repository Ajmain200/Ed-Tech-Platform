import { useState } from 'react'
import {
  createDiscussionComment,
  createDiscussionPost,
} from '../../api/classroomApi.js'

function CommentNode({ comment, classroomId, postId, onRefresh, depth = 0 }) {
  const [replyOpen, setReplyOpen] = useState(false)
  const [replyText, setReplyText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function handleReply(event) {
    event.preventDefault()
    if (!replyText.trim()) return
    setError('')
    setSubmitting(true)
    try {
      await createDiscussionComment(classroomId, postId, {
        body: replyText.trim(),
        parentId: comment.id,
      })
      setReplyText('')
      setReplyOpen(false)
      await onRefresh()
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={`comment-node ${depth > 0 ? 'is-nested' : ''}`}>
      <div className="comment-meta">
        <strong>{comment.author_name}</strong>
        <span className="role-pill">{comment.author_role}</span>
        <span>· {new Date(comment.created_at).toLocaleString()}</span>
      </div>
      <p className="comment-body">{comment.body}</p>
      <button
        type="button"
        className="track-link"
        onClick={() => setReplyOpen((prev) => !prev)}
      >
        {replyOpen ? 'Cancel' : 'Reply'}
      </button>

      {replyOpen && (
        <form className="reply-form" onSubmit={handleReply}>
          <textarea
            rows={2}
            placeholder={`Reply to ${comment.author_name}...`}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            required
          />
          {error && <p className="form-message error">{error}</p>}
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Posting...' : 'Post Reply'}
          </button>
        </form>
      )}

      {comment.replies?.length > 0 && (
        <div className="comment-children">
          {comment.replies.map((child) => (
            <CommentNode
              key={child.id}
              comment={child}
              classroomId={classroomId}
              postId={postId}
              onRefresh={onRefresh}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function DiscussionThread({ post, classroomId, onRefresh }) {
  const [commentText, setCommentText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function handleCommentSubmit(event) {
    event.preventDefault()
    if (!commentText.trim()) return
    setError('')
    setSubmitting(true)
    try {
      await createDiscussionComment(classroomId, post.id, {
        body: commentText.trim(),
        parentId: null,
      })
      setCommentText('')
      await onRefresh()
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <article className="panel-card discussion-card">
      <div className="comment-meta">
        <strong>{post.author_name}</strong>
        <span className="role-pill">{post.author_role}</span>
        <span>· {new Date(post.created_at).toLocaleString()}</span>
      </div>
      <h3>{post.title}</h3>
      {post.body && <p className="discussion-body">{post.body}</p>}

      <form className="comment-form" onSubmit={handleCommentSubmit}>
        <textarea
          rows={2}
          placeholder="Add a comment to this discussion..."
          value={commentText}
          onChange={(e) => setCommentText(e.target.value)}
          required
        />
        {error && <p className="form-message error">{error}</p>}
        <button type="submit" className="btn btn-secondary" disabled={submitting}>
          {submitting ? 'Commenting...' : 'Comment'}
        </button>
      </form>

      <div className="comments-thread">
        {post.comments.length === 0 ? (
          <p className="muted-text">No comments yet. Start the conversation!</p>
        ) : (
          post.comments.map((comment) => (
            <CommentNode
              key={comment.id}
              comment={comment}
              classroomId={classroomId}
              postId={post.id}
              onRefresh={onRefresh}
            />
          ))
        )}
      </div>
    </article>
  )
}

export default function ForumSection({ classroomId, isTeacher, posts, onRefresh }) {
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function handleCreatePost(event) {
    event.preventDefault()
    if (!title.trim()) return
    setError('')
    setSubmitting(true)
    try {
      await createDiscussionPost(classroomId, {
        title: title.trim(),
        body: body.trim(),
      })
      setTitle('')
      setBody('')
      await onRefresh()
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="classroom-section">
      {isTeacher && (
        <form className="panel-card stack-form" onSubmit={handleCreatePost}>
          <h3>Start a Discussion Thread</h3>
          <input
            type="text"
            placeholder="Discussion title (e.g. Q&A on PostgreSQL Joins)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <textarea
            rows={3}
            placeholder="Share a prompt, question, or topic for the class..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          {error && <p className="form-message error">{error}</p>}
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Publishing...' : 'Publish Discussion'}
          </button>
        </form>
      )}

      {posts.length === 0 ? (
        <div className="panel-card">
          <p className="muted-text">
            {isTeacher
              ? 'No discussion threads yet. Start one above!'
              : 'The teacher has not started any discussion threads yet.'}
          </p>
        </div>
      ) : (
        <div className="stack-list">
          {posts.map((post) => (
            <DiscussionThread
              key={post.id}
              post={post}
              classroomId={classroomId}
              onRefresh={onRefresh}
            />
          ))}
        </div>
      )}
    </div>
  )
}
