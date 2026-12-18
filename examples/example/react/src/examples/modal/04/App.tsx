import { useState } from 'react'
import { Button } from '@expcat/tigercat-react/Button'
import { Input } from '@expcat/tigercat-react/Input'
import { Modal } from '@expcat/tigercat-react/Modal'
import { Select } from '@expcat/tigercat-react/Select'
import { DatePicker } from '@expcat/tigercat-react/DatePicker'

export default function App() {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [project, setProject] = useState<string | number | null>('website')
  const [dueDate, setDueDate] = useState<Date | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const save = (event: { preventDefault(): void }) => {
    if (!name.trim()) {
      event.preventDefault()
      setError('请填写姓名')
      return
    }
    setError('')
    setSaving(true)
    return new Promise<void>((resolve) => window.setTimeout(resolve, 500))
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>编辑资料</Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="编辑资料"
        maskClosable={false}
        onOk={save}
        onClose={() => setSaving(false)}
        footer={({ ok, cancel }) => (
          <div className="flex justify-end gap-2">
            <Button variant="secondary" disabled={saving} onClick={cancel}>
              取消
            </Button>
            <Button loading={saving} onClick={ok}>
              保存
            </Button>
          </div>
        )}>
        <div className="space-y-3">
          <label className="space-y-1 text-sm">
            <span>姓名</span>
            <Input
              placeholder="请输入姓名"
              value={name}
              onChange={(v) => setName(String(v ?? ''))}
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span>项目（浮层自动使用 Modal layer）</span>
            <Select
              multiple={false}
              value={project}
              options={[
                { label: '网站改版', value: 'website' },
                { label: '移动端发布', value: 'mobile' },
                { label: '设计系统', value: 'design-system' }
              ]}
              onChange={(value) => {
                if (value !== undefined && !Array.isArray(value)) setProject(value)
              }}
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span>截止日期</span>
            <DatePicker value={dueDate} onChange={setDueDate} />
          </label>
          <label className="space-y-1 text-sm">
            <span>邮箱</span>
            <Input
              placeholder="name@example.com"
              value={email}
              onChange={(v) => setEmail(String(v ?? ''))}
            />
          </label>
          {error ? (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </Modal>
    </>
  )
}
