'use client';

// Page de démonstration temporaire — sert à valider la direction visuelle des
// composants shadcn/ui avant la migration à grande échelle. À retirer une fois
// la migration terminée.

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import {
  Table, TableHeader, TableBody, TableRow, TableHead, TableCell,
} from '@/components/ui/table';
import {
  Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle,
  DialogDescription, DialogFooter, DialogClose,
} from '@/components/ui/dialog';
import { Pencil, Trash2 } from 'lucide-react';

export default function UiKitPage() {
  return (
    <div className="p-6 md:p-10 space-y-10 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold font-[family-name:var(--font-syne)]">Kit UI — shadcn/ui</h1>
        <p className="text-sm text-ink-secondary mt-1">
          Démonstration des composants partagés avant migration. Toutes les couleurs sont reprises telles
          qu&apos;elles existent déjà dans l&apos;app (bleu = action principale, émeraude = confirmation, rouge = suppression).
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-ink-secondary uppercase tracking-wide">Boutons</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button>Action principale</Button>
          <Button variant="success">Confirmer</Button>
          <Button variant="destructive">Supprimer</Button>
          <Button variant="outline">Secondaire</Button>
          <Button variant="ghost">Discret</Button>
          <Button variant="link">Lien</Button>
          <Button disabled>Désactivé</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Petit (36px)</Button>
          <Button size="default">Défaut (44px)</Button>
          <Button size="icon" aria-label="Icône"><Pencil className="h-4 w-4" /></Button>
          <Button size="compact" variant="ghost" aria-label="Éditer (dense)"><Pencil className="h-3 w-3" /></Button>
          <Button size="compact" variant="ghost" aria-label="Supprimer (dense)"><Trash2 className="h-3 w-3" /></Button>
        </div>
      </section>

      <section className="space-y-3 max-w-sm">
        <h2 className="text-sm font-semibold text-ink-secondary uppercase tracking-wide">Champs</h2>
        <div>
          <Label htmlFor="demo-name">Nom du chauffeur</Label>
          <Input id="demo-name" placeholder="Ex. Koffi Bamba" />
        </div>
        <div>
          <Label htmlFor="demo-phone">Téléphone</Label>
          <Input id="demo-phone" placeholder="+225 07 00 00 00 00" disabled />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-ink-secondary uppercase tracking-wide">Badges</h2>
        <div className="flex flex-wrap gap-2">
          <Badge>Actif</Badge>
          <Badge variant="success">Payé</Badge>
          <Badge variant="destructive">En retard</Badge>
          <Badge variant="secondary">Annulé</Badge>
          <Badge variant="outline">Brouillon</Badge>
        </div>
      </section>

      <section className="space-y-3 max-w-md">
        <h2 className="text-sm font-semibold text-ink-secondary uppercase tracking-wide">Carte</h2>
        <Card>
          <CardHeader>
            <CardTitle>Véhicule CI-2847-AB</CardTitle>
            <CardDescription>Bus 70 places — Ligne Abidjan–Yamoussoukro</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-ink-secondary">Dernier contrôle technique : 12/11/2026. Prochain entretien dans 2 400 km.</p>
          </CardContent>
          <CardFooter>
            <Button size="sm">Voir le détail</Button>
            <Button size="sm" variant="outline">Planifier</Button>
          </CardFooter>
        </Card>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-ink-secondary uppercase tracking-wide">Tableau</h2>
        <div className="rounded-xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Arrêt</TableHead>
                <TableHead>Heure</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {['Gare de Yopougon', 'Gare d\'Adjamé', 'Gare de Yamoussoukro'].map((stop, i) => (
                <TableRow key={stop}>
                  <TableCell>{stop}</TableCell>
                  <TableCell className="text-ink-secondary">0{6 + i}:30</TableCell>
                  <TableCell><Badge variant={i === 0 ? 'success' : 'secondary'}>{i === 0 ? 'Passé' : 'À venir'}</Badge></TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button size="compact" variant="ghost" aria-label={`Éditer ${stop}`}><Pencil className="h-3 w-3" /></Button>
                      <Button size="compact" variant="ghost" aria-label={`Supprimer ${stop}`}><Trash2 className="h-3 w-3" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-ink-secondary uppercase tracking-wide">Modale</h2>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline">Ouvrir une modale</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Supprimer l&apos;arrêt ?</DialogTitle>
              <DialogDescription>Cette action est irréversible.</DialogDescription>
            </DialogHeader>
            <p className="text-sm text-ink-secondary">
              L&apos;arrêt « Gare de Yopougon » sera retiré de l&apos;itinéraire.
            </p>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Annuler</Button>
              </DialogClose>
              <DialogClose asChild>
                <Button variant="destructive">Supprimer</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </section>
    </div>
  );
}
