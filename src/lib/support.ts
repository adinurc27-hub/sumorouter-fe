import { api, type SupportInfo } from './api'

/** The Support page's settings; the sidebar uses it too, to show or hide the entries. */
export const supportQuery = { queryKey: ['support'], queryFn: () => api<SupportInfo>('/support'), staleTime: 60_000 }

/** wa.me wants the number in international form, digits only; a local 08… number is Indonesian. */
export function whatsappLink(number: string) {
  let digits = number.replace(/\D/g, '')
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`
  return `https://wa.me/${digits}`
}
