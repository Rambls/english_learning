import { useTranslation } from 'react-i18next'
import { Select } from '@mantine/core'

interface Props {
  students: ReadonlyArray<{ id: string; name: string }>
  value: string
  onChange: (id: string) => void
}

/** Teacher: choose one of the students; typing narrows a long list. */
export default function StudentPicker({ students, value, onChange }: Props) {
  const { t } = useTranslation()
  return (
    <Select
      label={t('cloud.student')}
      searchable
      allowDeselect={false}
      // a tap selects the current name, so typing starts a new search
      onFocus={(e) => e.currentTarget.select()}
      nothingFoundMessage={t('students.none')}
      data={students.map((s) => ({ value: s.id, label: s.name || s.id.slice(0, 8) }))}
      value={value || null}
      onChange={(id) => id && onChange(id)}
    />
  )
}
