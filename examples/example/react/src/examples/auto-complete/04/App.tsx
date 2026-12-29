import { AutoComplete } from '@expcat/tigercat-react/AutoComplete'

const options = Array.from({ length: 1000 }, (_, index) => ({
  label: `条目 ${index + 1}`,
  value: index + 1
}))

export default function App() {
  return (
    <AutoComplete aria-label="查找条目" placeholder="搜索条目" options={options} listHeight={256} />
  )
}
