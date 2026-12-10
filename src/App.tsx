import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { RichText, Copy } from './Markdown'
import type { Chat, Summary, Info } from './types'
import './browser'
import './style.css'
const api = window.winter
const paths: Record<string, string> = {
  plus: 'M12 5v14M5 12h14',
  search: 'M20 20l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
  chat: 'M4 4h16v12H9l-5 4z',
  panel: 'M3 4h18v16H3zM9 4v16',
  settings: 'M4 7h8m4 0h4M4 17h3m4 0h9M12 4v6M8 14v6',
  arrow: 'M12 19V5m-6 6 6-6 6 6',
  write: 'm4 19 4-1L20 6l-3-3L5 15z',
  study: 'M3 5q5-2 9 1 4-3 9-1v13q-5-2-9 1-4-3-9-1zM12 6v13',
  code: 'm8 7-5 5 5 5m8-10 5 5-5 5m-3-13-2 16',
  idea: 'M8 16c0-3-3-3-3-7a7 7 0 0 1 14 0c0 4-3 4-3 7zm1 4h6',
  more: 'M4 12h2m5 0h2m5 0h2',
  close: 'M5 5l14 14M19 5 5 19',
  stop: 'M6 6h12v12H6z',
  right: 'm9 5 7 7-7 7',
}
function Icon({ name }: { name: string }) {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  )
}
function Star() {
  return (
    <svg aria-hidden="true" width="29" height="29" viewBox="0 0 32 32">
      <path fill="currentColor" d="m16 0 3.3 12.7L32 16l-12.7 3.3L16 32l-3.3-12.7L0 16l12.7-3.3z" />
    </svg>
  )
}
const ideas = [
  ['study', 'Study', 'Explain a concept', 'Explain a concept step by step: '],
  ['write', 'Write', 'Find the right words', 'Help me write '],
  ['code', 'Code', 'Work through a problem', 'Help me understand this code:\n'],
  ['idea', 'Brainstorm', 'Explore new ideas', 'Brainstorm ideas for '],
]
const mod = navigator.platform.includes('Mac') ? '⌘' : 'Ctrl'
function App() {
  const [threads, setThreads] = useState<Summary[]>([]),
    [chat, setChat] = useState<Chat | null>(null),
    [info, setInfo] = useState<Info | null>(null)
  const [matches, setMatches] = useState<Summary[]>([])
  const [draft, setDraft] = useState(''),
    [query, setQuery] = useState(''),
    [dialog, setDialog] = useState(''),
    [title, setTitle] = useState(''),
    [note, setNote] = useState('')
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'system'),
    [side, setSide] = useState(innerWidth > 740),
    [width, setWidth] = useState(Number(localStorage.getItem('sidebar')) || 254),
    [now, setNow] = useState(Date.now())
  const current = useRef(''),
    editor = useRef<HTMLTextAreaElement>(null),
    scroll = useRef<HTMLDivElement>(null),
    near = useRef(true),
    modal = useRef<HTMLDialogElement>(null),
    pending = useRef(false),
    revision = useRef(0)
  const busy = Boolean(info?.active),
    isStreaming = !!chat && info?.active === chat.id
  const wait = Math.max(0, Math.ceil(((info?.retryUntil || 0) - now) / 1000))
  function error(e: unknown) {
    setNote(String(e).replace(/^Error: Error invoking remote method '[^']+': Error: /, ''))
  }
  async function refresh(id: string, restore = false) {
    const rev = ++revision.current
    const [item, list, status] = await Promise.all([api.get(id), api.list(), api.info()])
    if (id !== current.current || rev !== revision.current) return
    setChat(item)
    setThreads(list)
    setInfo(status)
    if (restore || item.messages.at(-1)?.status === 'failed') setDraft(item.draft)
  }
  async function select(id: string) {
    current.current = id
    near.current = true
    setDraft('')
    setChat(null)
    setDialog('')
    setQuery('')
    await refresh(id, true)
    if (innerWidth <= 740) setSide(false)
    editor.current?.focus()
  }
  async function newChat() {
    await select(await api.newChat())
  }
  useEffect(() => {
    ;(async () => {
      const list = await api.list()
      await select(list[0]?.id || (await api.newChat()))
    })().catch(error)
    return api.onUpdate((id) => {
      if (current.current === id) refresh(id).catch(error)
      else api.info().then(setInfo)
    })
  }, [])
  useEffect(() => {
    const breakpoint = matchMedia('(max-width:740px)')
    const change = () => setSide(!breakpoint.matches)
    breakpoint.addEventListener('change', change)
    return () => breakpoint.removeEventListener('change', change)
  }, [])
  useEffect(() => {
    if (dialog !== 'Search chats') return
    let live = true
    api
      .search(query)
      .then((rows) => {
        if (live) setMatches(rows)
      })
      .catch(error)
    return () => {
      live = false
    }
  }, [dialog, query, threads])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('theme', theme)
  }, [theme])
  useEffect(() => {
    if (dialog && !modal.current?.open) modal.current?.showModal()
    else if (!dialog && modal.current?.open) modal.current.close()
  }, [dialog])
  useEffect(() => {
    if (!note) return
    const t = setTimeout(() => setNote(''), 4000)
    return () => clearTimeout(t)
  }, [note])
  useEffect(() => {
    if (!wait) return
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [wait])
  useEffect(() => {
    if (near.current && scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight
  }, [chat])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return
      if (e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setQuery('')
        setDialog('Search chats')
      }
      if (e.key.toLowerCase() === 'n') {
        e.preventDefault()
        newChat().catch(error)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  function edit(s: string) {
    setDraft(s)
    if (chat) api.draft(chat.id, s).catch(error)
  }
  async function send(retry = false) {
    if (!chat || busy || pending.current || wait || (!retry && !draft.trim())) return
    const id = chat.id,
      original = draft
    pending.current = true
    try {
      if (!retry) await api.draft(id, draft)
      setDraft('')
      await api.send(id, retry ? null : draft)
      if (id === current.current) await refresh(id, true)
    } catch (e) {
      if (id === current.current) setDraft(original)
      error(e)
    } finally {
      pending.current = false
      editor.current?.focus()
    }
  }
  function resize(n: number) {
    const v = Math.max(195, Math.min(370, n))
    setWidth(v)
    localStorage.setItem('sidebar', String(v))
  }
  const last = chat?.messages.at(-1)
  const chatButtons = (items: Summary[]) =>
    items.map((t) => (
      <button
        key={t.id}
        className={'thread ' + (t.id === chat?.id ? 'selected' : '')}
        onClick={() => select(t.id).catch(error)}
      >
        <Icon name="chat" />
        <span>{t.title}</span>
      </button>
    ))
  return (
    <div
      className={'app ' + (side ? 'with-side' : '')}
      style={{ '--side-width': width + 'px' } as React.CSSProperties}
    >
      {side && (
        <>
          <aside>
            <div className="brand">
              <Star />
              Winter AI
            </div>
            <button className="new" onClick={() => newChat().catch(error)}>
              <Icon name="plus" />
              New chat<kbd>{mod} N</kbd>
            </button>
            <button
              className="search"
              onClick={() => {
                setQuery('')
                setDialog('Search chats')
              }}
            >
              <Icon name="search" />
              Search chats<kbd>{mod} K</kbd>
            </button>
            <h2>Conversations</h2>
            <nav aria-label="Conversations">{chatButtons(threads)}</nav>
            <button className="settings" onClick={() => setDialog('Settings')}>
              <Icon name="settings" />
              Settings
            </button>
            <div
              role="separator"
              aria-label="Sidebar width"
              aria-orientation="vertical"
              aria-valuenow={width}
              aria-valuemin={195}
              aria-valuemax={370}
              tabIndex={0}
              className="resize"
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                  e.preventDefault()
                  resize(width + (e.key === 'ArrowRight' ? 12 : -12))
                }
              }}
              onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) resize(e.clientX)
              }}
            />
          </aside>
          <button className="scrim" aria-label="Close sidebar" onClick={() => setSide(false)} />
        </>
      )}
      <main>
        <header className="bar">
          <button aria-label="Toggle sidebar" onClick={() => setSide(!side)}>
            <Icon name="panel" />
          </button>
          <span className="divider" />{' '}
          <span className="bar-title">{chat?.title || 'New chat'}</span>
          <span className="mode">
            <i />
            {info?.mock ? 'Mock mode' : info ? 'NVIDIA NIM' : 'Starting'}
          </span>
          <button
            aria-label="Conversation options"
            onClick={() => setDialog('Conversation options')}
          >
            <Icon name="more" />
          </button>
        </header>
        <div
          className="scroll"
          ref={scroll}
          onScroll={(e) => {
            const el = e.currentTarget
            near.current = el.scrollHeight - el.scrollTop - el.clientHeight < 96
          }}
        >
          {!chat?.messages.length ? (
            <div className="welcome">
              <img className="landscape" alt="" src="landscape.svg" />
              <div className="intro">
                <h1>What’s on your mind?</h1>
                <p>Study, write, code, or explore an idea with Winter AI.</p>
              </div>
              <div className="ideas">
                {ideas.map(([icon, label, caption, seed]) => (
                  <button
                    key={label}
                    disabled={!chat || busy}
                    onClick={() => {
                      edit(seed)
                      editor.current?.focus()
                    }}
                  >
                    <Icon name={icon} />
                    <strong>{label}</strong>
                    <small>{caption}</small>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <section className="transcript" aria-label="Chat messages">
              {chat.messages.map((m) => (
                <article className={m.role} key={m.id}>
                  <div className="author">
                    {m.role === 'assistant' ? (
                      <>
                        <Star />
                        Winter AI
                      </>
                    ) : (
                      <>You</>
                    )}
                  </div>
                  {m.role === 'user' ? (
                    <div className="user-text">{m.content}</div>
                  ) : (
                    <>
                      <RichText text={m.content} />
                      {m.status === 'streaming' && !m.content && (
                        <span role="status">Thinking…</span>
                      )}
                      {['failed', 'stopped'].includes(m.status) && (
                        <p className="status" role="status">
                          {m.status === 'failed' ? 'Failed' : 'Stopped'} · {m.detail}
                        </p>
                      )}
                      <div className="actions">
                        {m.content && <Copy text={m.content} />}{' '}
                        {last?.id === m.id && m.status !== 'streaming' && (
                          <button disabled={busy || !!wait} onClick={() => send(true)}>
                            {wait
                              ? 'Retry in ' + wait + 's'
                              : m.status === 'complete'
                                ? 'Regenerate'
                                : 'Retry'}
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </article>
              ))}
            </section>
          )}
        </div>
        <footer>
          <div className="composer">
            <textarea
              ref={editor}
              value={draft}
              disabled={isStreaming}
              maxLength={32000}
              rows={2}
              aria-label="Message Winter AI"
              placeholder="Message Winter AI…"
              onChange={(e) => edit(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  send()
                }
              }}
            />
            <div className="compose-tools">
              <span>
                <Star />
                Winter AI
              </span>
              {isStreaming ? (
                <button aria-label="Stop response" onClick={() => api.stop(chat!.id)}>
                  <Icon name="stop" />
                </button>
              ) : (
                <button
                  aria-label="Send message"
                  disabled={!chat || busy || !draft.trim() || !!wait}
                  onClick={() => send()}
                >
                  <Icon name="arrow" />
                </button>
              )}
            </div>
          </div>
          <div className="hint">
            {wait
              ? 'Rate limit · retry in ' + wait + 's'
              : 'Enter to send  ·  Shift + Enter for a new line'}
          </div>
        </footer>
      </main>
      <dialog ref={modal} onCancel={() => setDialog('')} onClose={() => setDialog('')}>
        <header>
          <h2>{dialog}</h2>
          <button aria-label="Close dialog" onClick={() => setDialog('')}>
            <Icon name="close" />
          </button>
        </header>
        {dialog === 'Settings' && (
          <>
            <label>
              Appearance
              <select value={theme} onChange={(e) => setTheme(e.target.value)}>
                <option value="system">System</option>
                <option value="dark">Dark</option>
                <option value="light">Light</option>
              </select>
            </label>
            <h3>Privacy and connection</h3>
            <p>
              Chats and drafts are saved in this browser profile. Clearing site data removes them.
              For a live reply, the private server sends your question and recent complete turns from
              this thread to NVIDIA.
            </p>
            <h3>{info?.mock ? 'Development mock' : 'NVIDIA NIM'}</h3>
            <p>{info?.mock ? 'Mock replies are generated locally for testing.' : info?.model}</p>
            <p>
              The server holds your NVIDIA credentials. Only the selected conversation is used to generate replies.
            </p>
            
          </>
        )}
        {dialog === 'Search chats' && (
          <>
            <input
              autoFocus
              aria-label="Search conversations"
              maxLength={256}
              placeholder="Search titles and messages…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div className="results">
              {chatButtons(matches)}
              {!matches.length && <p>No matching chats.</p>}
            </div>
          </>
        )}
        {dialog === 'Conversation options' && chat && (
          <div className="options">
            <button
              onClick={() => {
                setTitle(chat.title)
                setDialog('Rename chat')
              }}
            >
              Rename chat
            </button>
            <button
              onClick={async () => {
                setDialog('')
                try {
                  if (await api.exportChat(chat.id)) setNote('Markdown exported.')
                } catch (e) {
                  error(e)
                }
              }}
            >
              Export Markdown
            </button>
            <button disabled={isStreaming} onClick={() => setDialog('Delete chat?')}>
              Delete chat
            </button>
          </div>
        )}
        {dialog === 'Rename chat' && chat && (
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              await api.rename(chat.id, title)
              await refresh(chat.id)
              setDialog('')
            }}
          >
            <label>
              Chat name
              <input
                autoFocus
                value={title}
                maxLength={100}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <button disabled={!title.trim()}>Save name</button>
          </form>
        )}
        {dialog === 'Delete chat?' && chat && (
          <>
            <p>Delete “{chat.title}” and its messages from this device?</p>
            <button
              onClick={async () => {
                await api.remove(chat.id)
                const list = await api.list()
                await select(list[0]?.id || (await api.newChat()))
              }}
            >
              Delete conversation
            </button>
          </>
        )}
      </dialog>
      {note && (
        <div role="status" className="toast">
          {note}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
