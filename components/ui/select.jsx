import * as React from "react"
import * as SelectPrimitive from "@radix-ui/react-select"
import { Check, ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

function normalizeOptions(children) {
  return React.Children.toArray(children)
    .filter(React.isValidElement)
    .map((child) => ({
      value: String(child.props.value ?? child.props.children ?? ""),
      label: child.props.children,
      disabled: child.props.disabled,
    }))
}

const Select = React.forwardRef(({ className, children, value, onChange, placeholder = "Select an option", ...props }, ref) => {
  const options = normalizeOptions(children)
  const selected = options.find((option) => option.value === String(value ?? "")) || null

  return (
    <SelectPrimitive.Root
      value={String(value ?? "")}
      onValueChange={(nextValue) => {
        if (onChange) {
          onChange({
            target: { value: nextValue },
            currentTarget: { value: nextValue },
          })
        }
      }}
    >
      <SelectPrimitive.Trigger
        ref={ref}
        className={cn(
          "flex h-10 w-full items-center justify-between rounded-xl border border-input bg-white px-3.5 py-2 text-left text-sm shadow-sm transition-colors focus:outline-none focus:ring-1 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        {...props}
      >
        <SelectPrimitive.Value placeholder={placeholder}>
          {selected ? selected.label : <span className="text-muted-foreground">{placeholder}</span>}
        </SelectPrimitive.Value>
        <SelectPrimitive.Icon asChild>
          <ChevronDown className="h-4 w-4 text-slate-500" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>

      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={8}
          className="z-50 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_18px_48px_rgba(15,23,42,0.16)]"
        >
          <SelectPrimitive.Viewport className="p-1.5">
            {options.map((option) => (
              <SelectPrimitive.Item
                key={option.value}
                value={option.value}
                disabled={option.disabled}
                className="relative flex cursor-pointer select-none items-center rounded-xl py-2.5 pl-3.5 pr-10 text-sm font-medium text-slate-700 outline-none transition data-[highlighted]:bg-indigo-50 data-[highlighted]:text-indigo-700 data-[disabled]:pointer-events-none data-[disabled]:opacity-40"
              >
                <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="absolute right-3 inline-flex items-center text-indigo-600">
                  <Check className="h-4 w-4" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
})

Select.displayName = "Select"

export { Select }
