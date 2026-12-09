import { petAvatar } from '../../utils/pet-avatar';
import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { switchMap } from 'rxjs';
import { ApiService } from '../../services/api.service';
import { LiveRefreshService } from '../../services/live-refresh.service';

interface PublicPet { name: string; species: string; breed: string; age: number; sex: string; digitalId: { code: string }; photoUrl: string | null; responsible?: { fullName: string; phone: string } | null; }

@Component({
  standalone: true,
  imports: [CommonModule],
  template: `<main class="qr-page"><article class="qr-card">
    <header><strong>VetCare</strong><div>DNI digital de mascota</div></header>
    <ng-container *ngIf="result$ | async as result; else loading">
      <ng-container *ngIf="result.data as p; else unavailable">
        <img [src]="p.photoUrl || avatar(p)" [alt]="p.photoUrl ? 'Fotografía de la mascota' : 'Imagen referencial'" (error)="fallbackPhoto($event, p)">
        <h1>{{ p.name }}</h1><p class="code">{{ p.digitalId.code }}</p>
        <dl><dt>Especie</dt><dd>{{ p.species }}</dd><dt>Raza</dt><dd>{{ p.breed || 'No indicada' }}</dd><dt>Edad al registro</dt><dd>{{ p.age }} años</dd><dt>Sexo</dt><dd>{{ p.sex }}</dd><dt>Persona responsable</dt><dd *ngIf="p.responsible as owner; else missingOwner">{{ owner.fullName }} · {{ owner.phone || 'Teléfono no registrado' }}</dd><ng-template #missingOwner><dd>Responsable no registrado</dd></ng-template></dl>
      </ng-container>
      <ng-template #unavailable><p role="alert">No se pudo consultar la mascota. {{ result.error }}</p></ng-template>
    </ng-container>
    <ng-template #loading><p role="status">Consultando mascota…</p></ng-template>
  </article></main>`,
  styles: [`.qr-page{min-height:100vh;background:#eef7f5;padding:24px 12px;display:grid;place-items:center}.qr-card{width:min(100%,440px);background:white;border-radius:18px;overflow:hidden;box-shadow:0 8px 32px #006b6122;text-align:center;padding-bottom:24px}.qr-card header{background:#006b61;color:white;padding:22px}.qr-card header strong{font-size:28px}.qr-card img{width:132px;height:132px;object-fit:cover;border-radius:50%;margin:24px auto 0}.qr-card h1{margin:20px 12px 4px;color:#006b61;overflow-wrap:anywhere}.code{font-weight:700}.qr-card dl{display:grid;grid-template-columns:1fr 1fr;text-align:left;gap:12px;margin:24px}.qr-card dd{margin:0;overflow-wrap:anywhere}.qr-card dt{color:#536661}.qr-card p{padding:0 16px}`]
})
export class PetQrComponent {
  private readonly api = inject(ApiService);
  private readonly refresh = inject(LiveRefreshService);
  readonly result$ = inject(ActivatedRoute).paramMap.pipe(switchMap(params => this.refresh.watch(() => this.api.get<PublicPet>(`/pet-qr/${encodeURIComponent(params.get('token') || '')}`))));
  readonly avatar = petAvatar;
  fallbackPhoto(event: Event, pet: PublicPet): void {
    const img = event.target as HTMLImageElement;
    const fallback = petAvatar(pet);
    if (img.getAttribute('src') !== fallback) { img.src = fallback; img.alt = 'Imagen referencial'; }
  }
}
