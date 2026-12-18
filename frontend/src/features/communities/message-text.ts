import { type Message } from '@/types/api'

/** A message's text for previews; an image shared without text shows its name. */
export function messageText(message: Pick<Message, 'text' | 'image'>): string {
  return message.text || (message.image ? `📷 ${message.image.fileName}` : '')
}
