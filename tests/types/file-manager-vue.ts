import { h } from 'vue'
import {
  FileManager,
  type VueFileManagerProps
} from '../../packages/vue/src/components/FileManager'

type FileManagerRuntimeProps = InstanceType<typeof FileManager>['$props']
type NonNullableProp<T> = NonNullable<T>

const currentPathMatches: NonNullableProp<
  VueFileManagerProps['currentPath']
> extends NonNullableProp<FileManagerRuntimeProps['currentPath']>
  ? NonNullableProp<FileManagerRuntimeProps['currentPath']> extends NonNullableProp<
      VueFileManagerProps['currentPath']
    >
    ? true
    : false
  : false = true

const defaultCurrentPathMatches: NonNullableProp<
  VueFileManagerProps['defaultCurrentPath']
> extends NonNullableProp<FileManagerRuntimeProps['defaultCurrentPath']>
  ? NonNullableProp<FileManagerRuntimeProps['defaultCurrentPath']> extends NonNullableProp<
      VueFileManagerProps['defaultCurrentPath']
    >
    ? true
    : false
  : false = true

const runtimeCurrent: FileManagerRuntimeProps['currentPath'] = ['dir', 2]
const runtimeDefault: FileManagerRuntimeProps['defaultCurrentPath'] = [2]

// @ts-expect-error currentPath must be an array, not a string
const invalidRuntimeCurrent: FileManagerRuntimeProps['currentPath'] = 'dir'
// @ts-expect-error defaultCurrentPath must be an array, not a string
const invalidRuntimeDefault: FileManagerRuntimeProps['defaultCurrentPath'] = 'dir'

const mixedVNode = h(FileManager, {
  files: [],
  currentPath: ['dir', 2],
  defaultCurrentPath: [2]
})

// @ts-expect-error h() rejects a non-array currentPath
const invalidHCurrent = h(FileManager, { files: [], currentPath: 'dir' })
// @ts-expect-error h() rejects a non-array defaultCurrentPath
const invalidHDefault = h(FileManager, { files: [], defaultCurrentPath: 2 })

void {
  currentPathMatches,
  defaultCurrentPathMatches,
  runtimeCurrent,
  runtimeDefault,
  invalidRuntimeCurrent,
  invalidRuntimeDefault,
  mixedVNode,
  invalidHCurrent,
  invalidHDefault
}
