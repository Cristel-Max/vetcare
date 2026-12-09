import { calendarField, rules, textField } from '../../utils/form-validation';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActionFeedbackService } from '../../services/action-feedback.service';
import { ActivatedRoute } from '@angular/router';
import { FormBuilder, Validators } from '@angular/forms';
import { Appointment, AppointmentFormValue, AppointmentStatus, Pet } from '../../models/clinic.models';
import { Subject, forkJoin, map, of } from 'rxjs';
import { ApiError } from '../../services/api-error';
import { AppointmentsService } from '../../services/appointments.service';
import { PetsService } from '../../services/pets.service';
import { LiveRefreshService } from '../../services/live-refresh.service';
import { addDays, localDate, localTime } from '../../utils/dates';
import { AuthService } from '../../services/auth.service';

@Component({ template: `
  <section class="page-title-row">
    <div>
      <div class="eyebrow">ORGANIZACIÓN</div>
      <h1>{{ auth.isStaff ? 'Agenda de citas' : 'Mis citas' }}</h1>
      <p class="muted">{{ auth.isStaff ? 'Programa atenciones y controla la disponibilidad de horarios.' : 'Reserva una atención para una de tus mascotas.' }}</p>
    </div>
  </section>
  <div class="alert alert-warning py-2" *ngIf="errorMessage" role="alert">{{ errorMessage }}</div>
  <div class="appointments-layout">
    <section class="content-card booking-card">
      <div class="card-heading">
        <div>
          <h2>Nueva cita</h2>
          <p>Los horarios ocupados no se pueden reservar</p>
        </div>
        <span class="round-icon peach">+</span>
      </div>
      <form [formGroup]="form" (ngSubmit)="book()" novalidate>
        <div class="field">
          <label for="appointmentService">Servicio</label>
          <select id="appointmentService" required class="form-select" formControlName="service">
            <option *ngFor="let service of services" [value]="service">{{ service }}</option>
          </select>
        </div>
        <div class="field" *ngIf="form.controls.serviceOption.value">
          <label for="appointmentServiceOption">Opción seleccionada</label>
          <input id="appointmentServiceOption" class="form-control" formControlName="serviceOption" readonly>
        </div>
        <div class="field">
          <label for="appointmentPet">Mascota</label>
          <select id="appointmentPet" required class="form-select" formControlName="petId">
            <option value="">Selecciona una mascota</option>
            <option *ngFor="let pet of bookablePets; trackBy: trackById" [value]="pet.id">
              {{ pet.name }} · {{ pet.owner.fullName }}
            </option>
          </select>
          <small class="field-error" *ngIf="invalid('petId')">
            Selecciona la mascota
          </small>
          <div class="booking-pet-preview" *ngIf="selectedBookingPet as pet">
            <vc-pet-photo class="booking-pet-avatar" [pet]="pet" [thumbnail]="true"></vc-pet-photo>
            <div>
              <strong>{{ pet.name }}</strong>
              <small>{{ pet.species }} · DNI Digital {{ pet.digitalId.code }}</small>
            </div>
          </div>
          <small class="field-hint" *ngIf="!bookablePets.length">
            Primero registra una mascota para agendar una cita
          </small>
        </div>
        <div class="field">
          <label for="appointmentDate">Fecha *</label>
          <input id="appointmentDate" required class="form-control" type="date" [min]="today" formControlName="date" (change)="onDateChange()">
          <small class="field-error" *ngIf="invalid('date')">
            Selecciona una fecha desde hoy
          </small>
        </div>
        <div class="field">
          <label>Horario disponible</label>
          <div class="time-grid">
            <button type="button" *ngFor="let time of times" class="time-option" [class.selected]="form.controls.time.value === time" [disabled]="isOccupied(time)" (click)="selectTime(time)">
              {{ time }}
            </button>
          </div>
          <small class="field-error" *ngIf="invalid('time')">
            Selecciona un horario libre
          </small>
          <small class="field-hint">
            Los horarios deshabilitados ya pasaron o están ocupados
          </small>
        </div>
        <div class="field">
          <label for="reason">Nota para la clínica</label>
          <textarea id="reason" maxlength="500" class="form-control" rows="3" formControlName="reason" placeholder="Cuéntanos algo que debamos saber"></textarea>
          <small class="field-error" *ngIf="invalid('reason')">La nota puede tener hasta 500 caracteres.</small>
        </div>
        <button class="btn btn-primary-soft w-100" type="submit" [disabled]="!bookablePets.length || saving">{{ saving ? 'Reservando…' : 'Confirmar cita' }}</button>
      </form>
    </section>
    <section class="content-card agenda-card">
      <div class="card-heading">
        <div>
          <h2>Citas programadas</h2>
          <p>{{ appointments.length }} atenciones registradas</p>
        </div>
        <select class="form-select filter-select" [(ngModel)]="statusFilter" aria-label="Filtrar citas por estado">
          <option value="Todas">Todos los estados</option>
          <option>Pendiente</option>
          <option>Confirmada</option>
          <option>Atendida</option>
          <option>Cancelada</option>
        </select>
      </div>
      <div class="agenda-list" *ngIf="filteredAppointments.length; else noAppointments">
        <article class="agenda-item" *ngFor="let appointment of filteredAppointments; trackBy: trackById" [appUpcomingAppointment]="appointment.date">
        <div class="agenda-date">
          <strong>{{ appointment.date | date:'dd' }}</strong>
          <span>{{ appointment.date | date:'MMM, yyyy' }}</span>
        </div><div class="agenda-details">
          <div class="agenda-pet">
            <vc-pet-photo *ngIf="petFor(appointment.petId) as pet" class="agenda-pet-avatar" [pet]="pet" [thumbnail]="true"></vc-pet-photo>
            <strong>{{ petName(appointment.petId) }}
            <span class="status-badge" [ngClass]="statusClass(appointment.status)">{{ appointment.status | appointmentStatus }}</span>
            </strong>
          </div>
          <span>{{ appointment.service || appointment.reason }}
            <span *ngIf="appointment.serviceOption"> · {{ appointment.serviceOption }}</span>
          </span>
          <small>{{ appointment.date | date:'EEEE, d MMMM' }} · {{ appointment.time }}</small>
        </div>
        <div class="agenda-actions" *ngIf="appointment.status !== 'Cancelada' && appointment.status !== 'Atendida'">
          <button class="action-link" *ngIf="auth.isStaff && appointment.status === 'Pendiente'" (click)="setStatus(appointment.id, 'Confirmada')">Confirmar</button>
          <button class="action-link danger-link" (click)="setStatus(appointment.id, 'Cancelada')">Cancelar</button>
        </div>
        <div class="agenda-actions" *appHasRole="['Administrador']">
          <button class="action-link danger-link" [disabled]="deleting" (click)="removeAppointment(appointment)">Eliminar</button>
        </div>
      </article>
    </div>
    <ng-template #noAppointments>
      <div class="empty-state">No hay citas para mostrar. Registra la primera desde el formulario</div>
    </ng-template>
    </section>
  </div>
` })
export class AppointmentsComponent implements OnInit {
  private readonly feedback = inject(ActionFeedbackService);
  private readonly liveRefresh = inject(LiveRefreshService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly agendaRefresh = new Subject<void>();
  private readonly availabilityRefresh = new Subject<void>();
  private agendaError = '';
  private availabilityError = '';
  readonly services = ['Consulta general', 'Vacunación', 'Desparasitación', 'Baño y cuidado'];
  readonly times = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '15:00', '15:30', '16:00', '16:30', '17:00'];
  pets: Pet[] = [];
  appointments: Appointment[] = [];
  taken: string[] = [];
  saving = false;
  deleting = false;
  statusFilter = 'Todas';
  readonly today = localDate(new Date());
  readonly defaultDate = this.firstBookableDate();
  readonly form = this.fb.group({
    petId: ['', Validators.required],
    date: [this.defaultDate, calendarField(this.today, 'min')],
    time: ['', Validators.required],
    service: ['Consulta general', Validators.required],
    serviceOption: ['', textField(0, rules.appointmentOptionMax)],
    reason: ['', textField(0, rules.appointmentReasonMax)]
  });

  constructor(
    private readonly fb: FormBuilder,
    private readonly petsApi: PetsService,
    private readonly appointmentsApi: AppointmentsService,
    private readonly route: ActivatedRoute,
    readonly auth: AuthService) {}

  ngOnInit(): void {
    const query = this.route.snapshot.queryParamMap;
    const service = query.get('service');
    const option = query.get('option');
    if (service && this.services.includes(service)) this.form.controls.service.setValue(service);
    if (option && option.trim().length <= rules.appointmentOptionMax) this.form.controls.serviceOption.setValue(option);
    let initialPet = query.get('petId');
    this.liveRefresh.watch(() => forkJoin({
      pets: this.petsApi.list({ includeDeleted: 'true' }),
      appointments: this.appointmentsApi.list()
    }), this.agendaRefresh).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ data, error }) => {
      this.agendaError = error ?? '';
      if (!data) return;

      this.pets = data.pets;
      this.appointments = data.appointments;
      const control = this.form.controls.petId;
      if (initialPet && !control.value && this.bookablePets.some(pet => pet.id === initialPet)) {
        control.setValue(initialPet);
      }
      initialPet = null;
    });

    this.liveRefresh.watch(() => {
      const date = this.form.controls.date.value;
      if (!date || this.form.controls.date.invalid) return of([]);
      return this.appointmentsApi.availability(date).pipe(map(availability => availability.taken));
    }, this.availabilityRefresh).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ data, error }) => {
      this.availabilityError = error ?? '';
      if (data) this.taken = data;
    });
  }

  get errorMessage(): string {
    return this.agendaError || this.availabilityError;
  }

  trackById(_index: number, item: { id: string }): string {
    return item.id;
  }

  get filteredAppointments(): Appointment[] {
    return this.statusFilter === 'Todas' ? this.appointments : this.appointments.filter(item => item.status === this.statusFilter);
  }

  get selectedBookingPet(): Pet | undefined {
    const id = this.form.controls.petId.value;
    return this.bookablePets.find(pet => pet.id === id);
  }

  get bookablePets(): Pet[] {
    return this.pets.filter(pet => !pet.deletedAt);
  }

  petFor(id: string): Pet | undefined {
    return this.pets.find(pet => pet.id === id);
  }

  invalid(field: string): boolean {
    const control = this.form.get(field);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  onDateChange(): void {
    this.form.controls.time.setValue('');
    this.taken = [];
    this.availabilityRefresh.next();
  }

  isOccupied(time: string): boolean {
    const date = this.form.controls.date.value;
    if (!date || this.form.controls.date.invalid) return true;
    if (date < this.today || (date === this.today && time <= localTime(new Date()))) return true;
    return this.taken.includes(time);
  }

  selectTime(time: string): void {
    if (!this.isOccupied(time)) this.form.controls.time.setValue(time);
  }

  book(): void {
    if (this.saving) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.feedback.showError('Revisa los campos indicados antes de reservar la cita.');
      return;
    }
    const time = this.form.controls.time.value ?? '';
    if (this.isOccupied(time)) {
      this.form.controls.time.setValue('');
      this.form.controls.time.markAsTouched();
      this.feedback.showError('Elige un horario disponible para la cita.');
      return;
    }
    this.saving = true;
    this.appointmentsApi.create(this.form.getRawValue() as AppointmentFormValue).subscribe({
      next: appointment => {
        this.appointments = [...this.appointments.filter(item => item.id !== appointment.id), appointment].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
        this.feedback.complete('Cita reservada', 'La cita quedó reservada y ya aparece en la agenda.');
        this.saving = false;
        this.form.reset({ petId: '', date: this.defaultDate, time: '', service: 'Consulta general', serviceOption: '', reason: '' });
        this.refreshAgenda();
      },
      error: (error: ApiError) => {
        this.feedback.showError(error.message);
        this.saving = false;
        this.refreshAgenda();
      }
    });
  }

  async setStatus(id: string, status: AppointmentStatus): Promise<void> {
    if (status === 'Cancelada' && !await this.feedback.confirm({
      title: '¿Cancelar cita?',
      message: 'El horario quedará disponible para una nueva reserva.',
      label: 'Cancelar cita',
      destructive: true
    })) return;

    this.appointmentsApi.updateStatus(id, status).subscribe({
      next: updated => {
        this.appointments = this.appointments.map(item => item.id === updated.id ? updated : item);
        const messages = {
          Pendiente: { title: 'Cita pendiente', body: 'La cita volvió a quedar pendiente de confirmación.' },
          Confirmada: { title: 'Cita confirmada', body: 'La cita figura como confirmada en la agenda.' },
          Atendida: { title: 'Atención registrada', body: 'La cita figura como atendida en la agenda.' },
          Cancelada: { title: 'Cita cancelada', body: 'La cita se canceló y el horario quedó libre.' }
        };
        this.feedback.complete(messages[updated.status].title, messages[updated.status].body);
        this.refreshAgenda();
      },
      error: (error: ApiError) => { this.feedback.showError(error.message); }
    });
  }

  async removeAppointment(appointment: Appointment): Promise<void> {
    if (this.deleting || !await this.feedback.confirm({
      title: '¿Eliminar cita?',
      message: 'La cita se eliminará definitivamente de la agenda.',
      label: 'Eliminar cita',
      destructive: true
    })) return;

    this.deleting = true;
    this.appointmentsApi.remove(appointment.id).subscribe({
      next: () => {
        this.appointments = this.appointments.filter(item => item.id !== appointment.id);
        this.feedback.complete('Cita eliminada', 'La cita se eliminó de la agenda.');
        this.deleting = false;
        this.refreshAgenda();
      },
      error: (error: ApiError) => {
        this.feedback.showError(error.message);
        this.deleting = false;
      }
    });
  }

  petName(id: string): string {
    return this.pets.find(pet => pet.id === id)?.name ?? 'Mascota';
  }

  statusClass(status: AppointmentStatus): string {
    return { Pendiente: 'badge-pending', Confirmada: 'badge-confirmed', Atendida: 'badge-done', Cancelada: 'badge-cancelled' }[status];
  }

  private refreshAgenda(): void {
    this.agendaRefresh.next();
    this.availabilityRefresh.next();
  }

  /** Si ya pasó el último horario de hoy, la fecha inicial es mañana. */
  private firstBookableDate(): string {
    const now = new Date();
    return this.times.some(time => time > localTime(now)) ? localDate(now) : localDate(addDays(now, 1));
  }
}
