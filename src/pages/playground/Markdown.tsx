import { memo, type ComponentProps } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { CodeSample } from '../../components/CodeSample'

/**
 * Renders model output as GitHub-flavored markdown. Raw HTML in the output is
 * ignored (react-markdown's default), so responses can't inject markup.
 */
export const Markdown = memo(function Markdown({ text }: { text: string }) {
  return (
    <div className="md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // Fenced blocks get a language label and copy button; inline code stays inline.
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children, ...rest }: ComponentProps<'code'>) => {
            const lang = /language-([\w+-]+)/.exec(className ?? '')?.[1]
            const raw = String(children ?? '')
            if (lang || raw.includes('\n')) return <CodeSample code={raw.replace(/\n$/, '')} lang={lang ?? 'text'} />
            return <code {...rest}>{children}</code>
          },
          a: ({ children, ...rest }) => (
            <a {...rest} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
          // Model output can carry injected instructions; a remote image would load (and
          // leak its URL's query) without a click. Show it as a link instead.
          img: ({ src, alt }) => (
            <a href={typeof src === 'string' ? src : undefined} target="_blank" rel="noopener noreferrer" className="break-all">
              [{alt || 'image'}]
            </a>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto">
              <table>{children}</table>
            </div>
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  )
})
