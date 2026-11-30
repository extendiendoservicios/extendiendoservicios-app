import { useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { es as esDayPicker } from 'react-day-picker/locale'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { IconButton, IconButtonGroup } from '@/components/IconButton'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  addDaysToIsoDate,
  formatDateOnly,
  localDateToIsoDate,
} from '@/features/settings/dateOnly'

function dateOnlyToLocalDate(isoDate: string): Date {
  const [year = 0, month = 1, day = 1] = isoDate.split('-').map(Number)
  return new Date(year, month - 1, day)
}

interface AgendaDayPickerProps {
  /** Día elegido (`YYYY-MM-DD`). */
  date: string
  /** Hoy (`YYYY-MM-DD`): «Hoy» aparece solo si el día elegido es otro. */
  today: string
  onChange: (date: string) => void
  /** Muestra la fecha escrita entre las flechas y «Hoy» (por omisión, sí). */
  showLabel?: boolean
}

/**
 * Selector de día de la Agenda (P38, AH-06): ‹ y › para el día anterior y el
 * siguiente, el calendario para elegir una fecha y «Hoy» para volver. Lo
 * comparten la Lista de empleados y el Detalle de jornada; cada uno guarda
 * su propio día.
 */
function AgendaDayPicker({
  date,
  today,
  onChange,
  showLabel = true,
}: AgendaDayPickerProps) {
  const [pickerOpen, setPickerOpen] = useState(false)
  return (
    <div className="flex items-center justify-between gap-2">
      <IconButtonGroup>
        <IconButton
          icon={ChevronLeft}
          aria-label="Día anterior"
          onClick={() => onChange(addDaysToIsoDate(date, -1))}
        />
        <IconButton
          icon={ChevronRight}
          aria-label="Día siguiente"
          onClick={() => onChange(addDaysToIsoDate(date, 1))}
        />
        <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <PopoverTrigger asChild>
                  <IconButton icon={CalendarDays} aria-label="Elegir fecha" />
                </PopoverTrigger>
              </TooltipTrigger>
              <TooltipContent>Elegir fecha</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <PopoverContent align="start" className="w-auto p-0">
            <Calendar
              mode="single"
              locale={esDayPicker}
              weekStartsOn={1}
              selected={dateOnlyToLocalDate(date)}
              defaultMonth={dateOnlyToLocalDate(date)}
              onSelect={(picked) => {
                if (picked) {
                  onChange(localDateToIsoDate(picked))
                  setPickerOpen(false)
                }
              }}
            />
          </PopoverContent>
        </Popover>
      </IconButtonGroup>
      {showLabel && (
        <p className="text-[13px] font-semibold text-text capitalize">
          {formatDateOnly(date)}
        </p>
      )}
      {date !== today && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onChange(today)}
        >
          Hoy
        </Button>
      )}
    </div>
  )
}

export { AgendaDayPicker }
