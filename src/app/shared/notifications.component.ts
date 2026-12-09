import { CommonModule } from '@angular/common';
import { Component, DestroyRef, ElementRef, HostListener, ViewChild, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subject, catchError, map, merge, of, switchMap, timer } from 'rxjs';
import { ApiService } from '../services/api.service';

interface Notice {
  id: string;
  title: string;
  petId: string;
  petName: string;
  section: 'citas' | 'historial';
  date: string;
  time?: string;
  read: boolean;
}

@Component({
  selector: 'vc-notifications',
  standalone: true,
  imports: [CommonModule, RouterLink],
  styleUrl: './notifications.component.css',
  template: `
    <button #bell type="button" class="notification-indicator" (click)="toggle()"
        [attr.aria-label]="unread ? 'Notificaciones, ' + unread + ' sin leer' : 'Notificaciones'"
        [attr.aria-expanded]="open" aria-controls="clinic-notifications">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/></svg>
      <span *ngIf="unread" class="badge-count" aria-hidden="true">{{ unread }}</span>
    </button>

    <section id="clinic-notifications" class="notice-panel" [hidden]="!open" aria-label="Notificaciones">
      <div class="notice-heading">
        <h2>Notificaciones</h2>
        <button *ngIf="unread" type="button" (click)="markAll()" [disabled]="saving">Marcar todas como leídas</button>
      </div>
      <p *ngIf="loading" role="status">Cargando notificaciones…</p>
      <p *ngIf="loadFailed" role="status">No se pudieron actualizar los avisos.</p>
      <p *ngIf="saveFailed" role="status">No se pudo marcar el aviso como leído. Intenta de nuevo.</p>
      <p *ngIf="!loading && !loadFailed && !notices.length">Aún no tienes notificaciones.</p>

      <ul *ngIf="notices.length" class="notice-list">
        <li *ngFor="let notice of notices; trackBy: noticeId">
          <a [routerLink]="['/app', notice.section]"
              [queryParams]="notice.section === 'historial' ? { pet: notice.petId, aviso: notice.id } : null"
              (click)="follow(notice)" [class.unread]="!notice.read">
            <span *ngIf="!notice.read" class="visually-hidden">Sin leer. </span>
            <strong>{{ notice.title }}</strong>
            <small>{{ notice.petName }} · {{ notice.date | date:'dd/MM/yyyy' }}<ng-container *ngIf="notice.time"> · {{ notice.time }}</ng-container></small>
          </a>
        </li>
      </ul>
    </section>
  `
})
export class NotificationsComponent {
  @ViewChild('bell', { static: true }) private readonly bell!: ElementRef<HTMLButtonElement>;
  private readonly destroyRef = inject(DestroyRef);
  private readonly refresh = new Subject<void>();
  open = false;
  loading = true;
  loadFailed = false;
  saveFailed = false;
  saving = false;
  notices: Notice[] = [];

  constructor(private readonly api: ApiService, private readonly host: ElementRef<HTMLElement>) {
    merge(timer(0, 30000), this.refresh).pipe(
      switchMap(() => this.api.get<Notice[]>('/notifications').pipe(
        map(notices => ({ notices, failed: false })),
        catchError(() => of({ notices: this.notices, failed: true }))
      )),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(({ notices, failed }) => {
      this.notices = notices;
      this.loading = false;
      this.loadFailed = failed;
    });
  }

  get unread(): number {
    return this.notices.filter(notice => !notice.read).length;
  }

  toggle(): void {
    this.open = !this.open;
    if (this.open) this.refresh.next();
  }

  noticeId(_index: number, notice: Notice): string {
    return notice.id;
  }

  follow(notice: Notice): void {
    if (!notice.read) this.markRead([notice.id]);
    this.open = false;
    this.bell.nativeElement.focus();
  }

  markAll(): void {
    this.markRead(this.notices.filter(notice => !notice.read).map(notice => notice.id));
  }

  @HostListener('document:click', ['$event'])
  closeOnOutsideClick(event: MouseEvent): void {
    if (this.open && !this.host.nativeElement.contains(event.target as Node)) this.open = false;
  }

  @HostListener('document:keydown.escape')
  closeOnEscape(): void {
    if (!this.open) return;
    this.open = false;
    this.bell.nativeElement.focus();
  }

  private markRead(ids: string[]): void {
    if (this.saving || !ids.length) return;
    this.saving = true;
    this.saveFailed = false;
    this.api.post<void>('/notifications/read', { ids }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving = false;
        this.refresh.next();
      },
      error: () => {
        this.saving = false;
        this.saveFailed = true;
      }
    });
  }
}
