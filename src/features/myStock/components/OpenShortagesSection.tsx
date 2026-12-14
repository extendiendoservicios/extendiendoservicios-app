import { useState } from 'react'
import { Link } from 'react-router'
import { BellRing, PackageMinus } from 'lucide-react'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { EmptyState } from '@/components/EmptyState'
import { isApiError } from '@/api/errors'
import type { OpenShortageReport } from '@/api/myStock'
import { formatPlace, formatShiftWhen } from '../format'
import { timeAgo } from '../logic'
import { useOpenShortagesQuery, useResolveShortageMutation } from '../queries'
import { ResolveShortageDialog } from './ResolveShortageDialog'

/** Cuántos avisos se ven de entrada; el resto se despliega con «Ver todos». */
const VISIBLE_LIMIT = 5

/** Qué falta: el artículo del catálogo o el texto libre. */
function reportTitle(report: OpenShortageReport): string {
  return report.supplyLabel ?? report.description ?? 'Insumo sin nombre'
}

/** Dónde: turno con fecha y horario, o sede (con el cliente). */
function reportPlace(report: OpenShortageReport): string | null {
  const place = formatPlace(report.clientName, report.siteName)
  if (report.shiftId && report.shiftDate && report.startTime) {
    const when = formatShiftWhen(report.shiftDate, report.startTime)
    const end = report.endTime ? `–${report.endTime.slice(0, 5)}` : ''
    return `Turno: ${place} · ${when}${end}`
  }
  return place ? `Sede: ${place}` : null
}

/**
 * «Avisos de faltante» del coordinador (P44.4, OS-06, D-19 a D-21): todos los
 * avisos abiertos, con quién avisó, dónde, el comentario y hace cuánto. Cada
 * uno se puede «Resolver» (con nota) o «Entregar» (abre el retiro en nombre de
 * quien avisó, con el artículo y el turno o la sede ya elegidos). Sin precios
 * ni stock (D-22).
 */
export function OpenShortagesSection({
  base,
  online,
}: {
  base: string
  online: boolean
}) {
  const { data, isLoading, isError } = useOpenShortagesQuery()
  const resolve = useResolveShortageMutation()
  const [resolving, setResolving] = useState<OpenShortageReport | null>(null)
  const [resolveError, setResolveError] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)

  async function handleResolve(note: string) {
    if (!resolving) return
    setResolveError(null)
    try {
      await resolve.mutateAsync({ reportId: resolving.id, note })
      setResolving(null)
      toast.success('Aviso resuelto.')
    } catch (error) {
      setResolveError(
        isApiError(error)
          ? error.message
          : 'No pudimos resolver el aviso. Probá de nuevo.',
      )
    }
  }

  return (
    <section className="flex flex-col gap-3" aria-label="Avisos de faltante">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[11px] font-semibold tracking-[0.4px] text-text-3 uppercase">
          Avisos de faltante
        </h2>
        {data && data.length > 0 && (
          <Badge variant="warning" aria-label={`${data.length} abiertos`}>
            {data.length}
          </Badge>
        )}
      </div>

      {isLoading ? (
        <p className="p-4 text-center text-[12.5px] text-text-3">Cargando…</p>
      ) : isError || !data ? (
        <Alert variant="crit">
          <AlertDescription>
            No pudimos cargar los avisos. Probá de nuevo en un momento.
          </AlertDescription>
        </Alert>
      ) : data.length === 0 ? (
        <EmptyState
          icon={BellRing}
          title="No hay avisos de faltante abiertos"
          className="py-4"
        />
      ) : (
        <ul className="flex flex-col gap-3" aria-label="Avisos abiertos">
          {(showAll ? data : data.slice(0, VISIBLE_LIMIT)).map((report) => {
            const place = reportPlace(report)
            return (
              <li key={report.id}>
                <Card>
                  <CardContent className="flex flex-col gap-[6px] py-[13px]">
                    <p className="text-[14px] font-semibold text-text">
                      {reportTitle(report)}
                    </p>
                    <p className="text-[12px] text-text-3">
                      Avisó {report.reportedByName || 'una persona'} ·{' '}
                      {timeAgo(report.createdAt)}
                    </p>
                    {place && (
                      <p className="text-[13px] text-text-2">{place}</p>
                    )}
                    {report.comment && (
                      <p className="text-[13px] text-text-2">
                        “{report.comment}”
                      </p>
                    )}
                    <div className="mt-1 flex gap-2">
                      {online ? (
                        <Button
                          asChild
                          size="md"
                          className="min-h-11 flex-1"
                          aria-label={`Entregar ${reportTitle(report)}`}
                        >
                          <Link
                            to={`${base}/insumos/retirar?aviso=${report.id}`}
                          >
                            <PackageMinus aria-hidden="true" />
                            Entregar
                          </Link>
                        </Button>
                      ) : (
                        <Button size="md" className="min-h-11 flex-1" disabled>
                          <PackageMinus aria-hidden="true" />
                          Entregar
                        </Button>
                      )}
                      <Button
                        size="md"
                        variant="ghost"
                        className="min-h-11 flex-1"
                        disabled={!online}
                        aria-label={`Resolver ${reportTitle(report)}`}
                        onClick={() => {
                          setResolveError(null)
                          setResolving(report)
                        }}
                      >
                        Resolver
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </li>
            )
          })}
        </ul>
      )}
      {data && data.length > VISIBLE_LIMIT && (
        <Button
          variant="ghost"
          size="md"
          className="min-h-11"
          aria-expanded={showAll}
          onClick={() => setShowAll((v) => !v)}
        >
          {showAll ? 'Ver menos' : `Ver todos (${data.length})`}
        </Button>
      )}

      <ResolveShortageDialog
        open={resolving != null}
        onOpenChange={(open) => {
          if (!open) setResolving(null)
        }}
        title={resolving ? reportTitle(resolving) : ''}
        isLoading={resolve.isPending}
        online={online}
        error={resolveError}
        onConfirm={(note) => void handleResolve(note)}
      />
    </section>
  )
}
