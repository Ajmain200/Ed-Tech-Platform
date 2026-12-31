import { downloadProtectedFile, requestJson } from './httpClient.js'

export function listClassrooms(search = '') {
  const query = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : ''
  return requestJson(`/api/classrooms${query}`)
}

export function createClassroom({ name, description }) {
  return requestJson('/api/classrooms', {
    method: 'POST',
    body: JSON.stringify({ name, description }),
  })
}

export function getClassroom(classroomId) {
  return requestJson(`/api/classrooms/${classroomId}`)
}

export function requestJoinClassroom(classroomId) {
  return requestJson(`/api/classrooms/${classroomId}/join`, {
    method: 'POST',
  })
}

export function listJoinRequests(classroomId) {
  return requestJson(`/api/classrooms/${classroomId}/requests`)
}

export function decideJoinRequest(classroomId, membershipId, status) {
  return requestJson(`/api/classrooms/${classroomId}/requests/${membershipId}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}

export function listTeacherReviews(classroomId) {
  return requestJson(`/api/classrooms/${classroomId}/reviews`)
}

export function submitTeacherReview(classroomId, { rating, comment }) {
  return requestJson(`/api/classrooms/${classroomId}/reviews`, {
    method: 'POST',
    body: JSON.stringify({ rating, comment }),
  })
}

export function listMaterialFolders(classroomId) {
  return requestJson(`/api/classrooms/${classroomId}/folders`)
}

export function createMaterialFolder(classroomId, name) {
  return requestJson(`/api/classrooms/${classroomId}/folders`, {
    method: 'POST',
    body: JSON.stringify({ name }),
  })
}

export function uploadMaterialFile(classroomId, folderId, file) {
  const formData = new FormData()
  formData.append('file', file)
  return requestJson(`/api/classrooms/${classroomId}/folders/${folderId}/files`, {
    method: 'POST',
    body: formData,
  })
}

export function downloadMaterialFile(classroomId, fileId, filename) {
  return downloadProtectedFile(
    `/api/classrooms/${classroomId}/files/${fileId}/download`,
    filename,
  )
}

export function listDiscussions(classroomId) {
  return requestJson(`/api/classrooms/${classroomId}/discussions`)
}

export function createDiscussionPost(classroomId, { title, body }) {
  return requestJson(`/api/classrooms/${classroomId}/discussions`, {
    method: 'POST',
    body: JSON.stringify({ title, body }),
  })
}

export function createDiscussionComment(classroomId, postId, { body, parentId = null }) {
  return requestJson(`/api/classrooms/${classroomId}/discussions/${postId}/comments`, {
    method: 'POST',
    body: JSON.stringify({ body, parent_id: parentId }),
  })
}

export function listAssignments(classroomId) {
  return requestJson(`/api/classrooms/${classroomId}/assignments`)
}

export function createAssignmentFolder(classroomId, { title, instructions, dueDate }) {
  return requestJson(`/api/classrooms/${classroomId}/assignments`, {
    method: 'POST',
    body: JSON.stringify({
      title,
      instructions,
      due_date: dueDate || null,
    }),
  })
}

export function submitAssignmentFile(classroomId, assignmentId, { note, file }) {
  const formData = new FormData()
  formData.append('note', note || '')
  formData.append('file', file)
  return requestJson(`/api/classrooms/${classroomId}/assignments/${assignmentId}/submit`, {
    method: 'POST',
    body: formData,
  })
}

export function downloadSubmissionFile(classroomId, submissionId, filename) {
  return downloadProtectedFile(
    `/api/classrooms/${classroomId}/submissions/${submissionId}/download`,
    filename,
  )
}
