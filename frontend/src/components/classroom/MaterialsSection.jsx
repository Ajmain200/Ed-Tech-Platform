import { useState } from 'react'
import {
  createMaterialFolder,
  downloadMaterialFile,
  uploadMaterialFile,
} from '../../api/classroomApi.js'

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function MaterialsSection({
  classroomId,
  isTeacher,
  folders,
  onRefresh,
}) {
  const [selectedFolderId, setSelectedFolderId] = useState(folders[0]?.id ?? null)
  const [newFolderName, setNewFolderName] = useState('')
  const [selectedFile, setSelectedFile] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const activeFolder =
    folders.find((f) => f.id === selectedFolderId) || folders[0] || null

  async function handleCreateFolder(event) {
    event.preventDefault()
    if (!newFolderName.trim()) return
    setError('')
    setBusy(true)
    try {
      const created = await createMaterialFolder(classroomId, newFolderName.trim())
      setNewFolderName('')
      setSelectedFolderId(created.id)
      await onRefresh()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleUploadFile(event) {
    event.preventDefault()
    if (!activeFolder || !selectedFile) {
      setError('Select a folder and choose a file to upload.')
      return
    }
    setError('')
    setBusy(true)
    try {
      await uploadMaterialFile(classroomId, activeFolder.id, selectedFile)
      setSelectedFile(null)
      event.target.reset()
      await onRefresh()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleDownload(fileItem) {
    setError('')
    try {
      await downloadMaterialFile(classroomId, fileItem.id, fileItem.original_filename)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="classroom-section">
      {isTeacher && (
        <div className="section-forms-grid">
          <form className="panel-card compact-form" onSubmit={handleCreateFolder}>
            <h3>Create Material Folder</h3>
            <div className="inline-row">
              <input
                type="text"
                placeholder="e.g. Week 1 Slides"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                required
              />
              <button type="submit" className="btn btn-secondary" disabled={busy}>
                Add Folder
              </button>
            </div>
          </form>

          <form className="panel-card compact-form" onSubmit={handleUploadFile}>
            <h3>
              Upload Any Material{' '}
              {activeFolder ? `→ ${activeFolder.name}` : ''}
            </h3>
            <div className="inline-row">
              <input
                type="file"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                required
              />
              <button type="submit" className="btn btn-primary" disabled={busy || !activeFolder}>
                {busy ? 'Uploading...' : 'Upload File'}
              </button>
            </div>
          </form>
        </div>
      )}

      {error && (
        <p className="form-message error" role="alert">
          {error}
        </p>
      )}

      <div className="folders-layout">
        <aside className="folder-list" aria-label="Material folders">
          <h3>Folders</h3>
          {folders.length === 0 ? (
            <p className="muted-text">No folders yet.</p>
          ) : (
            folders.map((folder) => (
              <button
                key={folder.id}
                type="button"
                className={`folder-item ${activeFolder?.id === folder.id ? 'active' : ''}`}
                onClick={() => setSelectedFolderId(folder.id)}
              >
                <span>📁 {folder.name}</span>
                <span className="count-pill">{folder.files.length}</span>
              </button>
            ))
          )}
        </aside>

        <div className="panel-card folder-contents">
          <h3>{activeFolder ? `📁 ${activeFolder.name}` : 'Select a folder'}</h3>
          {!activeFolder || activeFolder.files.length === 0 ? (
            <p className="muted-text">
              {isTeacher
                ? 'No files in this folder yet. Upload slides, PDFs, code, or any material above.'
                : 'No materials uploaded to this folder yet.'}
            </p>
          ) : (
            <ul className="file-list">
              {activeFolder.files.map((item) => (
                <li key={item.id} className="file-row">
                  <div>
                    <strong>{item.original_filename}</strong>
                    <span className="meta-line">
                      {formatBytes(item.size_bytes)} · Uploaded{' '}
                      {new Date(item.created_at).toLocaleString()}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => handleDownload(item)}
                  >
                    View / Download
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
