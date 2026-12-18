import { Separator } from '@/components/ui/separator'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { ProfileForm } from './profile-form'

export function Profile() {
  return (
    <>
      <Header>
        <Search />
        <div className='ms-auto flex items-center space-x-4'>
          <ThemeSwitch />
          <ConfigDrawer />
          <ProfileDropdown />
        </div>
      </Header>

      <Main>
        <div className='space-y-0.5'>
          <h1 className='text-2xl font-bold tracking-tight md:text-3xl'>
            Profile
          </h1>
          <p className='text-muted-foreground'>
            This is how others will see you on the site.
          </p>
        </div>
        <Separator className='my-4 lg:my-6' />
        <div className='max-w-2xl'>
          <ProfileForm />
        </div>
      </Main>
    </>
  )
}
