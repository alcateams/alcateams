import { type Message } from '@/types/api'
import { isDisplayableImage } from './attachments'

/** A message's text for previews; a file shared without text shows its name. */
export function messageText(
  message: Pick<Message, 'text' | 'attachment'>
): string {
  if (message.text || !message.attachment) return message.text
  const icon = isDisplayableImage(message.attachment.mimeType) ? '📷' : '📎'
  return `${icon} ${message.attachment.name}`
}
