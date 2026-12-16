"use client"

import { useQueryErrorResetBoundary } from "@tanstack/react-query"
import { CloudOffIcon } from "lucide-react"
import { catchError, type ErrorInfo } from "next/error"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"

function SectionError({ title }: { title: string }, { reset }: ErrorInfo) {
  const { reset: resetQueries } = useQueryErrorResetBoundary()

  return (
    <Card>
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <CloudOffIcon />
          </EmptyMedia>
          <EmptyTitle>Couldn&apos;t load {title}</EmptyTitle>
          <EmptyDescription>
            The market data provider didn&apos;t respond.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button
            variant="outline"
            onClick={() => {
              resetQueries()
              reset()
            }}
          >
            Try again
          </Button>
        </EmptyContent>
      </Empty>
    </Card>
  )
}

/** Keeps a failing section from taking the rest of the page down with it. */
export const SectionBoundary = catchError(SectionError)
