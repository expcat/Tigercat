import { useEffect, useState } from 'react'
import { FormItem } from '@expcat/tigercat-react/FormItem'
import { Mentions } from '@expcat/tigercat-react/Mentions'

const users = [
  { id: 'member-1', value: 'alpha', label: 'Alpha' },
  { id: 'member-2', value: 'beta', label: 'Beta' },
  { id: 'member-3', value: 'charlie', label: 'Charlie' }
]
const refreshedUsers = [users[2], users[0], users[1]]

export default function App() {
  const [value, setValue] = useState('')
  const [query, setQuery] = useState('')
  const [options, setOptions] = useState(users)
  const [picked, setPicked] = useState('')

  useEffect(() => {
    setOptions(users)
    if (query !== 'a') return
    const timer = window.setTimeout(() => setOptions(refreshedUsers), 2500)
    return () => window.clearTimeout(timer)
  }, [query])

  return (
    <div className="w-full max-w-lg space-y-2">
      <FormItem label="异步提及">
        <Mentions
          value={value}
          onChange={setValue}
          options={options}
          filterOption={false}
          onSearch={(next) => setQuery(next)}
          onSelect={(option) => setPicked(option.id ?? option.value)}
        />
      </FormItem>
      <p className="text-sm">输入 @a，用方向键或鼠标高亮 Beta，等候选重排后按 Enter。</p>
      {picked && <output>已选成员 ID {picked}</output>}
    </div>
  )
}
