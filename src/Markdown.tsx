import React, { useState } from 'react'
import Markdown from 'react-markdown'
import hljs from 'highlight.js/lib/core'
import javascript from 'highlight.js/lib/languages/javascript'
import typescript from 'highlight.js/lib/languages/typescript'
import python from 'highlight.js/lib/languages/python'
import java from 'highlight.js/lib/languages/java'
import cpp from 'highlight.js/lib/languages/cpp'
import json from 'highlight.js/lib/languages/json'
import bash from 'highlight.js/lib/languages/bash'
import sql from 'highlight.js/lib/languages/sql'
import css from 'highlight.js/lib/languages/css'
import xml from 'highlight.js/lib/languages/xml'
for (const [name, language] of Object.entries({
  javascript,
  typescript,
  python,
  java,
  cpp,
  json,
  bash,
  sql,
  css,
  xml,
}))
  hljs.registerLanguage(name, language)
export function Copy({ text }: { text: string }) {
  const [copied, set] = useState(false)
  return (
    <button
      onClick={async () => {
        await window.winter.copy(text)
        set(true)
        setTimeout(() => set(false), 1300)
      }}
    >
      {copied ? 'Copied' : 'Copy'}
    </button>
  )
}
export function RichText({ text }: { text: string }) {
  return (
    <Markdown
      skipHtml
      components={{
        img: () => null,
        a: ({ href, children }) =>
          /^https?:\/\//i.test(href || '') ? (
            <a
              href={href}
              onClick={(e) => {
                e.preventDefault()
                window.winter.link(href!).catch(() => {})
              }}
            >
              {children}
            </a>
          ) : (
            <>{children}</>
          ),
        pre: ({ node, children }) => {
          const code = node?.children[0]
          if (code?.type !== 'element' || code.tagName !== 'code') return <pre>{children}</pre>
          const lang = String(code.properties.className || '').replace(/^language-/, '')
          const raw = code.children
            .map((x) => (x.type === 'text' ? x.value : ''))
            .join('')
            .replace(/\n$/, '')
          return (
            <div className="codebox">
              <header>
                {lang || 'Plain text'}
                <Copy text={raw} />
              </header>
              <pre>
                {hljs.getLanguage(lang) ? (
                  <code
                    dangerouslySetInnerHTML={{
                      __html: hljs.highlight(raw, { language: lang }).value,
                    }}
                  />
                ) : (
                  <code>{raw}</code>
                )}
              </pre>
            </div>
          )
        },
      }}
    >
      {text}
    </Markdown>
  )
}
