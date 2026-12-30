"use client"

import * as React from "react"
import * as TabsPrimitive from "@radix-ui/react-tabs"

import { cn } from "@/lib/utils"

function Tabs({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn("flex flex-col gap-4", className)}
      {...props}
    />
  )
}

function TabsList({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        "border border-[#24305a] bg-[rgba(7,11,26,.6)] text-[#94a3c8] inline-flex h-10 w-fit max-w-full items-center justify-start overflow-x-auto no-scrollbar rounded-xl p-[3px] gap-1",
        className
      )}
      {...props}
    />
  )
}

function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "inline-flex h-full flex-1 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-transparent px-3.5 py-1.5 text-sm font-medium text-slate-600 whitespace-nowrap transition-all duration-150 hover:text-slate-900 focus-visible:border-ring focus-visible:ring-ring/30 focus-visible:ring-2 outline-none disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-[#1b2547] data-[state=active]:text-[#e6eaf5] data-[state=active]:shadow-xs [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    />
  )
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("flex-1 outline-none", className)}
      {...props}
    />
  )
}

export { Tabs, TabsList, TabsTrigger, TabsContent }
