import { SplitButton, type SplitButtonOption } from '@/components/shared/SplitButton/SplitButton'
import { type ToolsGroup, useToolsChoice, useToolsChoiceActions } from './toolsChoiceStore'

export type ToolsOption = SplitButtonOption

type Props = {
  group: ToolsGroup
  label: string
  /** The first one is the default until the user picks another one. */
  options: ToolsOption[]
  optionFirst?: boolean
}

/** A `SplitButton` that opens the option the user picked last in this browser. */
export const ToolsSplitButton = ({ group, label, options, optionFirst }: Props) => {
  const currentId = useToolsChoice(group)
  const { choose } = useToolsChoiceActions()

  return (
    <SplitButton
      label={label}
      options={options}
      currentId={currentId}
      onChoose={(optionId) => choose(group, optionId)}
      optionFirst={optionFirst}
    />
  )
}
