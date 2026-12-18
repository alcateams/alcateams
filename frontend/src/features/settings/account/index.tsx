import { ContentSection } from '../components/content-section'
import { AccountForm } from './account-form'

export function SettingsAccount() {
  return (
    <ContentSection
      title='Account'
      desc='Update your account settings. Set your name, date of birth and
          preferred language.'
    >
      <AccountForm />
    </ContentSection>
  )
}
