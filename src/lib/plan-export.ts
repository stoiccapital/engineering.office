/**
 * Quartalsplanung export — shared by the Plan and Übersicht tabs so both
 * produce the same file. One row per todo (flat, pivot-friendly), limited to
 * the weeks of the picked quarter and the employees currently shown (team
 * filter). Project names are read from the Projektliste store at click time;
 * if it isn't loaded yet the column stays empty.
 */
import type { Employee, QuartalPlan } from '@/types'
import { TODO_STATE_LABELS } from '@/types'
import { useProjektliste } from '@/projektliste-store'
import { monthOfISOWeek, quarterOfISOWeek, weeksInISOYear } from '@/lib/iso-week'
import type { ExportRow, ExportSheet } from '@/lib/export'

const DAY_LABELS = ['Mo', 'Di', 'Mi', 'Do', 'Fr']
const MONTH_LABELS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez']

export const PLAN_EXPORT_COLUMNS = [
  'Jahr',
  'Quartal',
  'Monat',
  'KW',
  'Standort',
  'Mitarbeiter',
  'Aufgabe',
  'Projekt',
  'Status',
  'Fortschritt %',
  'Tage',
  'Übertragen',
  'Ablehnungsgrund',
]

export function planExportFilename(year: number, quarter: string): string {
  return `quartalsplanung-${year}${quarter === 'all' ? '' : `-${quarter}`}`
}

export function buildPlanExportSheets({
  plan,
  year,
  quarter,
  groups,
}: {
  plan: QuartalPlan
  year: number
  quarter: string
  /** Visible employees in display order, with their group (Standort) label. */
  groups: ReadonlyArray<{ label: string; items: ReadonlyArray<{ emp: Employee; empIndex: number }> }>
}): ExportSheet[] {
  const projects = new Map(
    (useProjektliste.getState().doc?.rows ?? []).map((r) => [r.id, r.projekt] as const),
  )
  const weeks: number[] = []
  for (let w = 1; w <= weeksInISOYear(year); w++) {
    if (quarter === 'all' || quarterOfISOWeek(year, w) === quarter) weeks.push(w)
  }

  const rows: ExportRow[] = []
  for (const week of weeks) {
    for (const g of groups) {
      for (const { emp, empIndex } of g.items) {
        for (const t of plan.todos?.[`${empIndex}:${week}`] ?? []) {
          rows.push({
            'Jahr': year,
            'Quartal': quarterOfISOWeek(year, week),
            'Monat': MONTH_LABELS[monthOfISOWeek(year, week)],
            'KW': week,
            'Standort': g.label,
            'Mitarbeiter': emp.name,
            'Aufgabe': t.text,
            'Projekt': t.projectId ? (projects.get(t.projectId) ?? '') : '',
            'Status': TODO_STATE_LABELS[t.state] ?? t.state,
            'Fortschritt %': t.progress ?? null,
            'Tage': t.days?.length ? t.days.map((d) => DAY_LABELS[d - 1] ?? d).join(', ') : '',
            'Übertragen': t.carriedOver ? 'ja' : '',
            'Ablehnungsgrund': t.rejectReason ?? '',
          })
        }
      }
    }
  }
  return [
    {
      name: 'Quartalsplanung',
      rows,
      columnOrder: PLAN_EXPORT_COLUMNS,
      columnWidths: { 'Aufgabe': 48, 'Projekt': 32, 'Mitarbeiter': 22, 'Ablehnungsgrund': 32 },
    },
  ]
}
