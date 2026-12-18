import { LayoutConfig, SidebarConfig } from '@/components/config-drawer'
import { ContentSection } from '../components/content-section'
import { AppearanceForm } from './appearance-form'

export function SettingsAppearance() {
  return (
    <ContentSection
      title='Appearance'
      desc='Customize the appearance of the app. Automatically switch between day
          and night themes.'
    >
      <div className='space-y-8'>
        <AppearanceForm />
        <SidebarConfig />
        <LayoutConfig />
      </div>
    </ContentSection>
  )
}
