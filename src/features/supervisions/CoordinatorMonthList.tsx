import { clientChipColors } from '@/features/planning/clientColors'
import {
  CRONOGRAMA_WEEKDAYS,
  type CronogramaDay,
  type CronogramaMonth,
} from '@/features/employees/cronograma'

/**
 * Mes de una persona para el celular (P45.5, D-22). La grilla de 7 columnas
 * de la dirección necesita unos 860 px; a 390 px cortaría las sedes y los
 * horarios. Acá se muestra el mismo mes (el que arma `buildCronogramaMonth`)
 * como una lista de los días con algo: fecha a la izquierda y, a la derecha,
 * cada turno con su horario y su sede completos, en el color del cliente,
 * los feriados y las licencias con su motivo. Solo lectura.
 */
function weekdayName(index: number): string {
  const name = CRONOGRAMA_WEEKDAYS[index] ?? ''
  return name.charAt(0) + name.slice(1).toLowerCase()
}

function DayRow({ day, index }: { day: CronogramaDay; index: number }) {
  const isHoliday = day.kind === 'holiday'
  const isLeave = day.kind === 'leave'
  return (
    <li
      data-testid={`dia-${day.date}`}
      data-kind={day.kind}
      className="flex gap-3 border-b border-border px-3 py-2.5 last:border-b-0"
    >
      <div className="flex w-11 shrink-0 flex-col items-center">
        <span className="text-[11px] font-semibold text-text-3">
          {weekdayName(index)}
        </span>
        <span className="text-[18px] leading-6 font-bold text-text tabular-nums">
          {day.day}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        {(isHoliday || day.holiday) && (
          <span className="w-fit rounded-md bg-danger px-2 py-0.5 text-[12px] font-bold text-white">
            {day.label ?? 'FERIADO'}
          </span>
        )}
        {isLeave && (
          <span className="rounded-md bg-neutral-300 px-2 py-1 text-[13px] font-bold break-words text-black">
            {day.label}
          </span>
        )}
        {day.shifts.map((shift) => {
          const colors = clientChipColors(shift.colorIndex)
          return (
            <div
              key={shift.key}
              data-testid="turno"
              className="rounded-md border px-2 py-1.5"
              style={
                colors
                  ? {
                      backgroundColor: colors.background,
                      color: colors.color,
                      borderColor: colors.dot,
                    }
                  : { backgroundColor: '#e5e7eb', color: '#111827' }
              }
            >
              <p className="text-[13px] font-bold tabular-nums">
                {shift.start} a {shift.end}
              </p>
              <p className="text-[12.5px] font-semibold break-words">
                {shift.site}
              </p>
            </div>
          )
        })}
      </div>
    </li>
  )
}

export function CoordinatorMonthList({ month }: { month: CronogramaMonth }) {
  const days = month.weeks
    .flatMap((week) => week.map((day, index) => ({ day, index })))
    .filter(({ day }) => day.inMonth && day.kind !== 'empty')

  if (days.length === 0) {
    return (
      <p className="rounded-xl border border-border bg-surface p-4 text-center text-[13px] text-text-3">
        No hay turnos, licencias ni feriados este mes.
      </p>
    )
  }
  return (
    <ul
      data-testid="mes-lista"
      className="overflow-hidden rounded-xl border border-border bg-surface"
    >
      {days.map(({ day, index }) => (
        <DayRow key={day.date} day={day} index={index} />
      ))}
    </ul>
  )
}
