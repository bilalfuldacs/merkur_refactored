import { forwardRef } from 'react'
import type { ReactNode } from 'react'
import InputAdornment from '@mui/material/InputAdornment'
import TextField from '@mui/material/TextField'
import type { TextFieldProps } from '@mui/material/TextField'

export type AppTextFieldProps = TextFieldProps & {
  startIcon?: ReactNode
  dataCy?: string
}

export const AppTextField = forwardRef<HTMLDivElement, AppTextFieldProps>(
  function AppTextField({ startIcon, slotProps, dataCy, id, name, ...props }, ref) {
    const inputSlot = slotProps?.input
    const inputSlotProps =
      inputSlot && typeof inputSlot === 'object' ? inputSlot : undefined
    const htmlInput = slotProps?.htmlInput
    const htmlInputProps =
      htmlInput && typeof htmlInput === 'object' ? htmlInput : undefined
    const resolvedCy =
      dataCy ||
      (typeof id === 'string' && id !== '' ? id : undefined) ||
      (typeof name === 'string' && name !== '' ? `field-${name}` : undefined)

    return (
      <TextField
        ref={ref}
        fullWidth
        variant="outlined"
        id={id}
        name={name}
        {...props}
        data-cy={resolvedCy}
        slotProps={{
          ...slotProps,
          htmlInput: {
            ...htmlInputProps,
            ...(resolvedCy ? { 'data-cy': `${resolvedCy}-input` } : {}),
          },
          input: {
            ...inputSlotProps,
            startAdornment: startIcon ? (
              <InputAdornment position="start" sx={{ color: 'text.secondary' }}>
                {startIcon}
              </InputAdornment>
            ) : inputSlotProps?.startAdornment,
          },
        }}
      />
    )
  },
)
