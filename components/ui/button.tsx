'use client'

import * as React from 'react'
import { Button as BaseButton } from '@base-ui/react/button'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-55 focus-visible:outline-[3px] focus-visible:outline-[#68d7d5] focus-visible:outline-offset-4',
  {
    variants: {
      variant: {
        default: 'bg-[#123957] text-white hover:bg-[#0d2e47]',
        teal: 'bg-[#129d98] text-white hover:bg-[#0f8884]',
        outline: 'border border-[#dfe9ed] bg-white text-[#123957] hover:border-[#129d98] hover:bg-[#f5fafb]',
        ghost: 'text-[#123957] hover:bg-[#f5fafb]',
        destructive: 'border border-[#f0b4b0] bg-[#fef3f2] text-[#8a1f17] hover:bg-[#fee4e2]',
      },
      size: {
        default: 'min-h-10 px-4 py-2',
        sm: 'min-h-9 px-3 text-xs',
        lg: 'min-h-12 px-6 text-[15px]',
        icon: 'size-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
)

export interface ButtonProps
  extends React.ComponentPropsWithoutRef<typeof BaseButton>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <BaseButton
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'

export { buttonVariants }
