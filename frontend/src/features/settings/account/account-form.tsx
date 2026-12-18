import { useEffect } from 'react'
import { z } from 'zod'
import { format, parseISO, startOfDay, subYears } from 'date-fns'
import { useForm } from 'react-hook-form'
import { CaretSortIcon, CheckIcon } from '@radix-ui/react-icons'
import { zodResolver } from '@hookform/resolvers/zod'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { DatePicker } from '@/components/date-picker'
import {
  useCurrentUser,
  useUpdateAccount,
} from '@/features/auth/api/current-user'

const languages = [
  { label: 'English', value: 'en' },
  { label: 'French', value: 'fr' },
  { label: 'German', value: 'de' },
  { label: 'Spanish', value: 'es' },
  { label: 'Portuguese', value: 'pt' },
  { label: 'Russian', value: 'ru' },
  { label: 'Japanese', value: 'ja' },
  { label: 'Korean', value: 'ko' },
  { label: 'Chinese', value: 'zh' },
] as const

const MIN_AGE = 14

/** Latest date of birth for someone who is at least `MIN_AGE` years old today. */
function latestAllowedBirthDate(): Date {
  return subYears(startOfDay(new Date()), MIN_AGE)
}

const accountFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Please enter your name.')
    .min(2, 'Name must be at least 2 characters.')
    .max(30, 'Name must not be longer than 30 characters.'),
  dob: z
    .date('Please select your date of birth.')
    .refine(
      (date) => date <= latestAllowedBirthDate(),
      `You must be at least ${MIN_AGE} years old.`
    ),
  language: z.string('Please select a language.'),
})

type AccountFormValues = z.infer<typeof accountFormSchema>

/** Maps the API's field names to the form's, to show server validation errors. */
const apiFieldToFormField: Record<string, keyof AccountFormValues> = {
  name: 'name',
  birthDate: 'dob',
  language: 'language',
}

type ApiError = { response?: { data?: { error?: unknown } } } | null

function getServerError(error: unknown): unknown {
  return (error as ApiError)?.response?.data?.error
}

function getErrorMessage(error: unknown): string {
  const serverError = getServerError(error)
  return typeof serverError === 'string'
    ? serverError
    : 'Unable to update your account. Please try again.'
}

export function AccountForm() {
  const { data: user, isLoading, isError } = useCurrentUser()
  const updateAccount = useUpdateAccount()

  const form = useForm<AccountFormValues>({
    resolver: zodResolver(accountFormSchema),
    defaultValues: { name: '' },
  })

  useEffect(() => {
    if (!user) return

    form.reset({
      name: user.name ?? '',
      // `parseISO` reads `YYYY-MM-DD` as local midnight, so the picker shows the stored day.
      dob: user.birthDate ? parseISO(user.birthDate) : undefined,
      language: user.language ?? undefined,
    })
  }, [user, form])

  const onSubmit = async (data: AccountFormValues) => {
    try {
      await updateAccount.mutateAsync({
        name: data.name.trim(),
        birthDate: format(data.dob, 'yyyy-MM-dd'),
        language: data.language,
      })
    } catch (error) {
      // Validation errors sent by the API are shown under the matching field.
      const serverError = getServerError(error)
      if (serverError && typeof serverError === 'object') {
        for (const [apiField, messages] of Object.entries(serverError)) {
          const field = apiFieldToFormField[apiField]
          if (field && Array.isArray(messages) && messages.length > 0) {
            form.setError(field, { message: String(messages[0]) })
          }
        }
      }
    }
  }

  if (isLoading) {
    return <p>Loading account...</p>
  }

  if (isError || !user) {
    return <p role='alert'>Unable to load your account. Please try again.</p>
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className='space-y-8'>
        <FormField
          control={form.control}
          name='name'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormControl>
                <Input placeholder='Your name' {...field} />
              </FormControl>
              <FormDescription>
                This is the name that will be displayed on your profile and in
                emails.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='dob'
          render={({ field }) => (
            <FormItem className='flex flex-col'>
              <FormLabel>Date of birth</FormLabel>
              <DatePicker
                selected={field.value}
                onSelect={field.onChange}
                maxDate={latestAllowedBirthDate()}
              />
              <FormDescription>
                Your date of birth is used to calculate your age.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='language'
          render={({ field }) => (
            <FormItem className='flex flex-col'>
              <FormLabel>Language</FormLabel>
              <Popover>
                <PopoverTrigger asChild>
                  <FormControl>
                    <Button
                      variant='outline'
                      role='combobox'
                      className={cn(
                        'w-[200px] justify-between',
                        !field.value && 'text-muted-foreground'
                      )}
                    >
                      {field.value
                        ? languages.find(
                            (language) => language.value === field.value
                          )?.label
                        : 'Select language'}
                      <CaretSortIcon className='ms-2 h-4 w-4 shrink-0 opacity-50' />
                    </Button>
                  </FormControl>
                </PopoverTrigger>
                <PopoverContent className='w-[200px] p-0'>
                  <Command>
                    <CommandInput placeholder='Search language...' />
                    <CommandEmpty>No language found.</CommandEmpty>
                    <CommandGroup>
                      <CommandList>
                        {languages.map((language) => (
                          <CommandItem
                            value={language.label}
                            key={language.value}
                            onSelect={() => {
                              form.setValue('language', language.value, {
                                shouldDirty: true,
                                shouldValidate: true,
                              })
                            }}
                          >
                            <CheckIcon
                              className={cn(
                                'size-4',
                                language.value === field.value
                                  ? 'opacity-100'
                                  : 'opacity-0'
                              )}
                            />
                            {language.label}
                          </CommandItem>
                        ))}
                      </CommandList>
                    </CommandGroup>
                  </Command>
                </PopoverContent>
              </Popover>
              <FormDescription>
                This is the language that will be used in the dashboard.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        {updateAccount.isError &&
          typeof getServerError(updateAccount.error) !== 'object' && (
            <p role='alert' className='text-sm text-destructive'>
              {getErrorMessage(updateAccount.error)}
            </p>
          )}

        {updateAccount.isSuccess && !form.formState.isDirty && (
          <p role='status' className='text-sm text-green-600'>
            Account updated successfully.
          </p>
        )}

        <Button
          type='submit'
          disabled={updateAccount.isPending || !form.formState.isDirty}
        >
          {updateAccount.isPending ? 'Saving...' : 'Update account'}
        </Button>
      </form>
    </Form>
  )
}
