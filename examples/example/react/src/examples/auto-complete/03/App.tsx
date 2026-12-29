import { useEffect, useState } from 'react'
import { AutoComplete } from '@expcat/tigercat-react/AutoComplete'

const initialOptions = [
  { id: 'framework-react', label: 'React', value: 'react' },
  { id: 'framework-vue', label: 'Vue', value: 'vue' },
  { id: 'framework-svelte', label: 'Svelte', value: 'svelte' }
]
const rankedOptions = [...initialOptions].sort((a, b) => b.label.localeCompare(a.label))

export default function App() {
  const [value, setValue] = useState<string | number | undefined>()
  const [searchValue, setSearchValue] = useState('')
  const [options, setOptions] = useState(initialOptions)

  useEffect(() => {
    const timer = window.setTimeout(
      () => setOptions(searchValue ? rankedOptions : initialOptions),
      1200
    )
    return () => window.clearTimeout(timer)
  }, [searchValue])

  return (
    <div className="space-y-2">
      <p className="text-sm text-[var(--tiger-text-secondary)]">
        输入 e，悬停 Vue。指针停在原处，等候选重新排序，再按 Enter 提交 Vue。
      </p>
      <AutoComplete
        value={value}
        onChange={setValue}
        searchValue={searchValue}
        onSearchChange={setSearchValue}
        options={options}
        allowFreeInput
        placeholder="输入或选择框架"
        className="w-full max-w-sm"
      />
      <p className="text-sm text-[var(--tiger-text-secondary)]">
        query: {searchValue || '空'} · value: {value ?? '未提交'}
      </p>
    </div>
  )
}
