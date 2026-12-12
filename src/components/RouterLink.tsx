import { forwardRef, type AnchorHTMLAttributes } from 'react'
import { Link } from 'react-router-dom'

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { to?: string }

const isExternal = (href: string) => /^(https?:|mailto:)/.test(href)

export const RouterLink = forwardRef<HTMLAnchorElement, Props>(({ href, to, ...rest }, ref) => {
  const target = href ?? to ?? ''
  if (isExternal(target)) return <a ref={ref} href={target} {...rest} />
  return <Link ref={ref} to={target} {...rest} />
})
RouterLink.displayName = 'RouterLink'
