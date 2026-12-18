import { describe, expect, it } from 'vitest'
import {
  ATTACHMENT_CATEGORY_ICONS,
  ATTACHMENT_CATEGORY_LABELS,
} from './attachment-category'

const CATEGORIES = ['image', 'pdf', 'document', 'spreadsheet', 'other'] as const

describe('attachment categories', () => {
  it('has a label and an icon for each category', () => {
    for (const category of CATEGORIES) {
      expect(ATTACHMENT_CATEGORY_LABELS[category]).toBeTruthy()
      expect(ATTACHMENT_CATEGORY_ICONS[category]).toBeTruthy()
    }
  })
})
