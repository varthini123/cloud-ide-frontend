import { useState, useEffect } from 'react'
import MonacoEditor from '@monaco-editor/react'
import api from '../api'

const LANGUAGE_MAP = {
  js: { name: 'javascript', piston: 'javascript' },
  jsx: { name: 'javascript', piston: 'javascript' },
  py: { name: 'python', piston: 'python' },
  java: { name: 'java', piston: 'java' },
  cpp: { name: 'cpp', piston: 'c++' },
  c: { name: 'c', piston: 'c' },
  ts: { name: 'typescript', piston: 'typescript' },
  go: { name: 'go', piston: 'go' },
}

export default function Editor() {
  const [files, setFiles] = useState([])
  const [activeFile, setActiveFile] = useState(null)
  const [code, setCode] = useState('')
  const [newFileName, setNewFileName] = useState('')
  const [showNewFile, setShowNewFile] = useState(false)
  const [output, setOutput] = useState('')
  const [running, setRunning] = useState(false)
  const [showTerminal, setShowTerminal] = useState(true)
  const user = JSON.parse(localStorage.getItem('user') || '{}')

  useEffect(() => { fetchFiles() }, [])

  // Ctrl+S to save
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault()
        saveFile()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activeFile, code])

  const fetchFiles = async () => {
    try {
      const res = await api.get('/api/files')
      setFiles(res.data)
    } catch (err) {
      console.error(err)
    }
  }

  const createFile = async () => {
    if (!newFileName.trim()) return
    try {
      const res = await api.post('/api/files', { name: newFileName, content: '' })
      setFiles([...files, res.data])
      setNewFileName('')
      setShowNewFile(false)
      openFile(res.data)
    } catch (err) {
      console.error(err)
    }
  }

  const openFile = (file) => {
    setActiveFile(file)
    setCode(file.content || '')
    setOutput('')
  }

  const saveFile = async () => {
    if (!activeFile) return
    try {
      await api.put(`/api/files/${activeFile.id}`, { content: code })
      setOutput('✅ File saved successfully!')
    } catch (err) {
      console.error(err)
    }
  }

  const deleteFile = async (fileId) => {
    try {
      await api.delete(`/api/files/${fileId}`)
      setFiles(files.filter(f => f.id !== fileId))
      if (activeFile?.id === fileId) {
        setActiveFile(null)
        setCode('')
        setOutput('')
      }
    } catch (err) {
      console.error(err)
    }
  }

  const runCode = async () => {
    if (!activeFile || !code) return
    const ext = activeFile.name.split('.').pop()
    const lang = LANGUAGE_MAP[ext]

    if (!lang) {
      setOutput('❌ Unsupported language. Use: .js .py .java .cpp .c .ts .go')
      return
    }

    setRunning(true)
    setOutput('⏳ Running...')

    try {
      const res = await api.post('/api/execute', {
        language: lang.piston,
        code: code
      })
      setOutput(res.data.output || '(no output)')
    } catch (err) {
      setOutput('❌ Execution failed: ' + err.message)
    } finally {
      setRunning(false)
    }
  }

  const getLanguage = (filename) => {
    if (!filename) return 'plaintext'
    const ext = filename.split('.').pop()
    return LANGUAGE_MAP[ext]?.name || 'plaintext'
  }

  const getFileIcon = (filename) => {
    if (!filename) return '📄'
    const ext = filename.split('.').pop()
    const icons = {
      js: '🟨', jsx: '⚛️', ts: '🔷', tsx: '⚛️',
      py: '🐍', java: '☕', cpp: '⚙️', c: '⚙️',
      html: '🌐', css: '🎨', json: '📋', md: '📝',
      go: '🐹'
    }
    return icons[ext] || '📄'
  }

  const logout = () => {
    localStorage.clear()
    window.location.href = '/login'
  }

  return (
    <div className="h-screen bg-gray-950 flex flex-col">
      {/* Top Bar */}
      <div className="h-10 bg-gray-900 border-b border-gray-800 flex items-center px-4 justify-between">
        <span className="text-blue-400 font-bold text-sm">☁ Cloud IDE</span>
        <div className="flex items-center gap-2">
          <span className="text-gray-400 text-xs">{user.username}</span>
          <button onClick={saveFile} className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white text-xs rounded">
            💾 Save
          </button>
          <button
            onClick={runCode}
            disabled={running}
            className="px-3 py-1 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white text-xs rounded"
          >
            {running ? '⏳ Running...' : '▶ Run'}
          </button>
          <button
            onClick={() => setShowTerminal(!showTerminal)}
            className="px-3 py-1 bg-gray-700 hover:bg-gray-600 text-white text-xs rounded"
          >
            🖥 Terminal
          </button>
          <button
            onClick={logout}
            className="px-3 py-1 bg-gray-700 hover:bg-gray-600 text-white text-xs rounded"
          >
            Logout
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <div className="w-56 bg-gray-900 border-r border-gray-800 flex flex-col">
          <div className="flex items-center justify-between px-3 py-2 border-b border-gray-800">
            <span className="text-gray-400 text-xs uppercase tracking-wider">Explorer</span>
            <button
              onClick={() => setShowNewFile(true)}
              className="text-gray-400 hover:text-white text-lg leading-none"
              title="New File"
            >+</button>
          </div>

          {showNewFile && (
            <div className="px-2 py-2 border-b border-gray-800">
              <input
                autoFocus
                type="text"
                placeholder="filename.js"
                className="w-full px-2 py-1 bg-gray-800 text-white text-xs rounded border border-gray-600 focus:outline-none focus:border-blue-500"
                value={newFileName}
                onChange={e => setNewFileName(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') createFile()
                  if (e.key === 'Escape') setShowNewFile(false)
                }}
              />
              <div className="flex gap-1 mt-1">
                <button onClick={createFile} className="text-xs text-blue-400 hover:text-blue-300">Create</button>
                <button onClick={() => setShowNewFile(false)} className="text-xs text-gray-500 hover:text-gray-400">Cancel</button>
              </div>
            </div>
          )}

          <div className="flex-1 overflow-y-auto">
            {files.length === 0 && (
              <p className="text-gray-600 text-xs px-3 py-4">No files yet. Click + to create one.</p>
            )}
            {files.map(file => (
              <div
                key={file.id}
                onClick={() => openFile(file)}
                className={`flex items-center justify-between px-3 py-1.5 cursor-pointer group ${
                  activeFile?.id === file.id
                    ? 'bg-gray-800 text-white border-l-2 border-blue-500'
                    : 'text-gray-400 hover:bg-gray-800 hover:text-white'
                }`}
              >
                <span className="text-xs truncate">
                  {getFileIcon(file.name)} {file.name}
                </span>
                <button
                  onClick={e => { e.stopPropagation(); deleteFile(file.id) }}
                  className="text-gray-600 hover:text-red-400 text-xs opacity-0 group-hover:opacity-100"
                >✕</button>
              </div>
            ))}
          </div>
        </div>

        {/* Main area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Editor */}
          <div className={`flex flex-col ${showTerminal ? 'h-2/3' : 'flex-1'}`}>
            {activeFile ? (
              <>
                <div className="h-8 bg-gray-900 border-b border-gray-800 flex items-center px-4 gap-2">
                  <span className="text-gray-300 text-xs">
                    {getFileIcon(activeFile.name)} {activeFile.name}
                  </span>
                </div>
                <div className="flex-1">
                  <MonacoEditor
                    height="100%"
                    language={getLanguage(activeFile.name)}
                    theme="vs-dark"
                    value={code}
                    onChange={val => setCode(val || '')}
                    options={{
                      fontSize: 14,
                      minimap: { enabled: false },
                      scrollBeyondLastLine: false,
                      automaticLayout: true,
                      fontFamily: 'JetBrains Mono, Fira Code, monospace',
                      fontLigatures: true,
                      cursorBlinking: 'smooth',
                      smoothScrolling: true,
                      lineNumbers: 'on',
                      renderLineHighlight: 'all',
                    }}
                  />
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center">
                <div className="text-center">
                  <p className="text-gray-600 text-5xl mb-3">☁</p>
                  <p className="text-gray-500 text-sm mb-1">Welcome to Cloud IDE</p>
                  <p className="text-gray-600 text-xs">Select a file or create a new one</p>
                </div>
              </div>
            )}
          </div>

          {/* Terminal */}
          {showTerminal && (
            <div className="h-1/3 bg-gray-950 border-t border-gray-800 flex flex-col">
              <div className="flex items-center justify-between px-4 py-1 border-b border-gray-800 bg-gray-900">
                <div className="flex items-center gap-2">
                  <span className="text-gray-400 text-xs font-bold">TERMINAL</span>
                  {activeFile && (
                    <span className="text-gray-600 text-xs">
                      — {getLanguage(activeFile.name).toUpperCase()}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => setOutput('')}
                  className="text-gray-600 hover:text-gray-400 text-xs"
                >
                  Clear
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 font-mono text-sm text-green-400 whitespace-pre-wrap">
                {output || <span className="text-gray-600">$ Press ▶ Run to execute your code...</span>}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Status Bar */}
      <div className="h-6 bg-blue-700 flex items-center px-4 gap-4 text-xs text-white">
        <span>☁ Cloud IDE</span>
        {activeFile && (
          <>
            <span>|</span>
            <span>{getFileIcon(activeFile.name)} {activeFile.name}</span>
            <span>|</span>
            <span>{getLanguage(activeFile.name).toUpperCase()}</span>
            <span>|</span>
            <span>Ctrl+S to save</span>
          </>
        )}
      </div>
    </div>
  )
}