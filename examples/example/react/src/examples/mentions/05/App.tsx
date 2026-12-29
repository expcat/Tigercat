import { Mentions } from '@expcat/tigercat-react/Mentions'

const options = Array.from({ length: 1000 }, (_, index) => ({
  label: `成员 ${index + 1}`,
  value: `member${index + 1}`
}))

export default function App() {
  return (
    <Mentions
      aria-label="查找成员"
      placeholder="输入 @ 提及成员"
      options={options}
      listHeight={256}
    />
  )
}
