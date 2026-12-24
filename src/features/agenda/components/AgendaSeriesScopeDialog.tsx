import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export type AgendaSeriesScope = 'one' | 'following'

/**
 * «¿A cuáles se aplica?» (P45, D-15): un evento que se repite se edita, se
 * colorea o se elimina «Solo este» o «Este y los siguientes». Aclara que los
 * siguientes resueltos o cancelados no se tocan. Resolver y cancelar no
 * pasan por acá: son siempre de a uno.
 */
function AgendaSeriesScopeDialog({
  open,
  onOpenChange,
  title,
  description,
  oneLabel,
  followingLabel,
  destructive = false,
  pending = false,
  onChoose,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  oneLabel: string
  followingLabel: string
  destructive?: boolean
  pending?: boolean
  onChoose: (scope: AgendaSeriesScope) => void
}) {
  const variant = destructive ? 'destructive' : 'primary'
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {description ??
              'Este evento se repite. «Este y los siguientes» no toca los que ya están resueltos o cancelados.'}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="max-sm:flex-col-reverse">
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            Volver
          </Button>
          <Button
            type="button"
            variant={destructive ? 'destructive' : 'ghost'}
            disabled={pending}
            onClick={() => onChoose('one')}
          >
            {oneLabel}
          </Button>
          <Button
            type="button"
            variant={variant}
            loading={pending}
            onClick={() => onChoose('following')}
          >
            {followingLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export { AgendaSeriesScopeDialog }
