import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { fromPostgrestError } from './errors'
import type { AssignmentBoardRow } from './assignments'
import type { EmployeeLeave } from './employees'

/**
 * Empleados del coordinador (P45.5, OT-05, D-21 a D-24). Solo lectura, por las
 * dos RPC de la migración 0100: el coordinador no lee `employees`,
 * `employee_leaves`, `shifts` ni `assignments`, así que la base entrega solo
 * lo permitido (nombre, foto, legajo, turnos y licencias con su motivo).
 */

export interface CoordinatorEmployee {
  profileId: string
  firstName: string
  lastName: string
  employeeNumber: number
  avatarPath: string | null
  isCoordinator: boolean
}

export interface CoordinatorEmployeeCalendar {
  employee: Omit<CoordinatorEmployee, 'isCoordinator'>
  assignments: AssignmentBoardRow[]
  leaves: EmployeeLeave[]
}

export const coordinatorEmployeesKeys = {
  all: ['coordinatorEmployees'] as const,
  list: () => [...coordinatorEmployeesKeys.all, 'list'] as const,
  calendar: (profileId: string, from: string, to: string) =>
    [...coordinatorEmployeesKeys.all, 'calendar', profileId, from, to] as const,
}

export async function fetchCoordinatorEmployees(): Promise<
  CoordinatorEmployee[]
> {
  const { data, error } = await supabase.rpc('get_coordinator_employees')
  if (error) throw fromPostgrestError(error)
  return (data ?? []).map((row) => ({
    profileId: row.profile_id,
    firstName: row.first_name,
    lastName: row.last_name,
    employeeNumber: row.employee_number,
    avatarPath: row.avatar_path ?? null,
    isCoordinator: row.is_coordinator,
  }))
}

interface RawCalendarAssignment {
  id: string
  shift_id: string
  shift_date: string
  shift_status: AssignmentBoardRow['shiftStatus']
  employee_id: string
  effective_start_time: string | null
  effective_end_time: string | null
  effective_open_ended: boolean | null
  client_id: string
  client_legal_name: string
  client_name: string
  client_calendar_color: number | null
  site_id: string
  site_name: string
}

interface RawCalendarLeave {
  id: string
  starts_on: string
  ends_on: string | null
  reason: string | null
}

interface RawCalendar {
  employee: {
    profile_id: string
    first_name: string
    last_name: string
    employee_number: number
    avatar_path: string | null
  }
  assignments: RawCalendarAssignment[]
  leaves: RawCalendarLeave[]
}

export async function fetchCoordinatorEmployeeCalendar(
  profileId: string,
  from: string,
  to: string,
): Promise<CoordinatorEmployeeCalendar> {
  const { data, error } = await supabase.rpc(
    'get_coordinator_employee_calendar',
    { p_employee_id: profileId, p_from: from, p_to: to },
  )
  if (error) throw fromPostgrestError(error)
  const raw = data as unknown as RawCalendar
  return {
    employee: {
      profileId: raw.employee.profile_id,
      firstName: raw.employee.first_name,
      lastName: raw.employee.last_name,
      employeeNumber: raw.employee.employee_number,
      avatarPath: raw.employee.avatar_path ?? null,
    },
    // Solo se completan las claves que usa el calendario; el resto no se pide.
    assignments: (raw.assignments ?? []).map((row) => ({
      id: row.id,
      shiftId: row.shift_id,
      shiftDate: row.shift_date,
      shiftStatus: row.shift_status,
      employeeId: row.employee_id,
      employeeFirstName: '',
      employeeLastName: '',
      siteId: row.site_id,
      siteName: row.site_name,
      clientName: row.client_name,
      clientId: row.client_id,
      clientCalendarColor: row.client_calendar_color,
      startTime: row.effective_start_time ?? '',
      endTime: row.effective_end_time ?? '',
      openEnded: row.effective_open_ended ?? false,
      status: 'expected',
      notes: null,
    })),
    leaves: (raw.leaves ?? []).map((leave) => ({
      id: leave.id,
      startsOn: leave.starts_on,
      endsOn: leave.ends_on,
      reason: leave.reason,
      deletedAt: null,
    })),
  }
}

export function useCoordinatorEmployeesQuery() {
  return useQuery({
    queryKey: coordinatorEmployeesKeys.list(),
    queryFn: fetchCoordinatorEmployees,
  })
}

export function useCoordinatorEmployeeCalendarQuery(
  profileId: string,
  from: string,
  to: string,
) {
  return useQuery({
    queryKey: coordinatorEmployeesKeys.calendar(profileId, from, to),
    queryFn: () => fetchCoordinatorEmployeeCalendar(profileId, from, to),
    enabled: Boolean(profileId),
  })
}
