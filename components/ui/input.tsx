import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(
        "flex h-11 w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-900",
        "transition-all duration-200",
        "placeholder:text-slate-400 placeholder:font-normal",
        "hover:border-slate-300 hover:bg-white",
        "focus:outline-none focus:ring-4 focus:ring-blue-100 focus:border-blue-500 focus:bg-white",
        "disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-slate-100",
        "file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-slate-700",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Input.displayName = "Input";

export { Input };
