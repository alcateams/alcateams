import { type AttachmentCategory } from '@/types/api'
import {
  File,
  FileImage,
  FileSpreadsheet,
  FileText,
  type LucideIcon,
} from 'lucide-react'

export const ATTACHMENT_CATEGORY_LABELS: Record<AttachmentCategory, string> = {
  image: 'Images',
  pdf: 'PDF',
  document: 'Documents',
  spreadsheet: 'Tableurs',
  other: 'Autres',
}

export const ATTACHMENT_CATEGORY_ICONS: Record<AttachmentCategory, LucideIcon> =
  {
    image: FileImage,
    pdf: FileText,
    document: FileText,
    spreadsheet: FileSpreadsheet,
    other: File,
  }
