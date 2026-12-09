import { calendarField, nameField, rules, textField } from '../../utils/form-validation';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, of } from 'rxjs';
import { ActionFeedbackService } from '../../services/action-feedback.service';
import { ActivatedRoute } from '@angular/router';
import { FormBuilder } from '@angular/forms';
import { MedicalRecord, MedicalRecordFormValue, Pet } from '../../models/clinic.models';
import { ApiError } from '../../services/api-error';
import { PetsService } from '../../services/pets.service';
import { LiveRefreshService } from '../../services/live-refresh.service';
import { RecordsService } from '../../services/records.service';
import { localDate } from '../../utils/dates';
import { AuthService } from '../../services/auth.service';

@Component({ template: `
  <section class="page-title-row">
    <div>
      <div class="eyebrow">SEGUIMIENTO</div>
      <h1>Historial médico</h1>
      <p class="muted">Consulta y registra las atenciones de cada paciente</p>
    </div>
  </section>
  <div class="alert alert-warning py-2" *ngIf="errorMessage" role="alert">{{ errorMessage }}</div>
  <section class="content-card history-selector">
    <div class="field">
      <label for="historyPet">Selecciona una mascota</label>
      <select id="historyPet" class="form-select" [(ngModel)]="selectedPetId" (ngModelChange)="loadRecords()">
        <option value="">Elige un paciente</option>
        <option *ngFor="let pet of pets; trackBy: trackById" [value]="pet.id">{{ pet.name }} · {{ pet.owner.fullName }}{{ pet.deletedAt ? ' · Eliminada' : '' }}</option>
      </select>
    </div>
    <div class="selected-pet" *ngIf="selectedPet as pet">
      <vc-pet-photo class="history-pet-photo" [pet]="pet" [thumbnail]="true"></vc-pet-photo>
      <div>
        <strong>{{ pet.name }}</strong>
        <span>
          {{ pet.species }} · {{ pet.breed || 'Raza no indicada' }} · {{ pet.age | petAge }}
        </span>
        <span class="dni-inline">DNI digital {{ pet.digitalId.code }}</span>
      </div>
      <div class="owner-mini">
        <small>RESPONSABLE</small>
        <strong>{{ pet.owner.fullName }}</strong>
        <span>{{ pet.owner.phone }}</span>
      </div>
    </div>
  </section>
  <div class="history-layout" *ngIf="selectedPet; else choosePet">
    <section class="content-card history-records">
      <div class="card-heading">
        <div>
          <h2>Atenciones anteriores</h2>
          <p>{{ records.length }} registros en su historial</p>
        </div>
      </div>
      <div class="record-list" *ngIf="records.length; else emptyRecords">
        <article class="record-item" *ngFor="let record of records; trackBy: trackById">
          <div class="record-date">
            <span>CONSULTA</span>
            <strong>{{ record.date | date:'dd' }}</strong>
            <small>{{ record.date | date:'MMM yyyy' }}</small>
          </div>
          <div class="record-content">
            <div class="record-title">
              <h3>{{ record.reason }}</h3>
              <span>{{ record.date | date:'d MMMM yyyy' }}</span>
            </div><div class="record-detail">
              <strong>Diagnóstico</strong>
              <p>{{ record.diagnosis }}</p>
            </div>
            <div class="record-detail">
              <strong>Tratamiento</strong>
              <p>{{ record.treatment }}</p>
            </div>
            <small class="vet-name">Atendió: {{ record.veterinarian }}</small>
            <button type="button" class="action-link danger-link" *appHasRole="['Administrador']" [disabled]="deleting" (click)="removeRecord(record)">Eliminar registro</button>
          </div>
        </article>
      </div>
      <ng-template #emptyRecords>
        <div class="empty-state">
          Este paciente aún no tiene atenciones guardadas
        </div>
      </ng-template>
    </section>
    <ng-container *appHasRole="['Administrador', 'Veterinario']">
      <section class="content-card new-record-card" *ngIf="!selectedPet?.deletedAt">
        <div class="card-heading">
          <div>
            <h2>Registrar atención</h2>
            <p>Guarda el resultado de una consulta</p>
          </div>
        </div>
        <form [formGroup]="form" (ngSubmit)="saveRecord()" novalidate>
          <div class="field">
            <label for="recordDate">Fecha</label>
            <input id="recordDate" required type="date" class="form-control" [max]="today" formControlName="date">
            <small class="field-error" *ngIf="invalid('date')">Selecciona una fecha válida hasta hoy.</small>
          </div>
          <div class="field">
            <label for="recordReason">Motivo de consulta *</label>
            <input id="recordReason" maxlength="150" required class="form-control" formControlName="reason" placeholder="Ej. Control anual">
            <small class="field-error" *ngIf="invalid('reason')">Escribe un motivo de 3 a 150 caracteres.</small>
          </div>
          <div class="field">
            <label for="diagnosis">Diagnóstico *</label>
            <textarea id="diagnosis" maxlength="1000" required class="form-control" rows="3" formControlName="diagnosis" placeholder="Hallazgos y evaluación"></textarea>
            <small class="field-error" *ngIf="invalid('diagnosis')">Escribe un diagnóstico de 3 a 1000 caracteres.</small>
          </div>
          <div class="field">
            <label for="treatment">Tratamiento indicado *</label>
            <textarea id="treatment" maxlength="1000" required class="form-control" rows="3" formControlName="treatment" placeholder="Medicamentos, cuidados o indicaciones"></textarea>
            <small class="field-error" *ngIf="invalid('treatment')">Escribe un tratamiento de 3 a 1000 caracteres.</small>
          </div>
          <div class="field">
            <label for="veterinarian">Profesional responsable *</label>
            <input id="veterinarian" maxlength="100" required class="form-control" formControlName="veterinarian" placeholder="Nombre del veterinario">
            <small class="field-error" *ngIf="invalid('veterinarian')">Usa de 3 a 100 caracteres con letras, espacios, puntos, guiones o apóstrofos.</small>
          </div>
          <button type="submit" class="btn btn-primary-soft w-100" [disabled]="saving">{{ saving ? 'Guardando…' : 'Guardar en el historial' }}</button>
        </form>
      </section>
      <div class="content-card empty-state" *ngIf="selectedPet?.deletedAt">Mascota eliminada: el historial se conserva en modo consulta.</div>
    </ng-container>
  </div>
  <div class="history-client-note" *ngIf="selectedPet && auth.isClient">
    La clínica registra los diagnósticos y tratamientos de tus mascotas. Aquí puedes consultar las atenciones guardadas
  </div>
  <ng-template #choosePet>
    <div class="content-card empty-state">{{ pets.length ? 'Selecciona una mascota para revisar sus atenciones.' : 'Aún no tienes mascotas. Registra una para consultar su historial.' }}</div>
    </ng-template>
` })
export class HistoryComponent implements OnInit {
  private readonly feedback = inject(ActionFeedbackService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly liveRefresh = inject(LiveRefreshService);
  private readonly recordsRefresh = new Subject<void>();
  private requestedPet: string | null = null;
  private petsError = '';
  private recordsError = '';
  pets: Pet[] = [];
  records: MedicalRecord[] = [];
  selectedPetId = '';
  saving = false;
  deleting = false;
  readonly today = localDate(new Date());
  readonly form = this.fb.group({
    date: [this.today, calendarField(this.today, 'max')],
    reason: ['', textField(3, rules.recordReasonMax)],
    diagnosis: ['', textField(3, rules.recordDescriptionMax)],
    treatment: ['', textField(3, rules.recordDescriptionMax)],
    veterinarian: [this.auth.isVet ? this.auth.currentUser?.fullName ?? '' : '', nameField()]
  });

  constructor(
    private readonly fb: FormBuilder,
    private readonly petsApi: PetsService,
    private readonly recordsApi: RecordsService,
    private readonly route: ActivatedRoute,
    readonly auth: AuthService) {}

  ngOnInit(): void {
    this.liveRefresh.watch(() => this.selectedPetId
      ? this.recordsApi.list({ petId: this.selectedPetId })
      : of([]), this.recordsRefresh).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ data, error }) => {
      this.recordsError = error ?? '';
      if (data) this.records = data;
    });

    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(query => {
      this.requestedPet = query.get('pet');
      this.selectRequestedPet();
    });

    this.liveRefresh.watch(() => this.petsApi.list({ includeDeleted: 'true' }))
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ data, error }) => {
        this.petsError = error ?? '';
        if (!data) return;

        this.pets = data;
        if (this.selectedPetId && !this.selectedPet) {
          this.selectedPetId = '';
          this.loadRecords();
        }
        this.selectRequestedPet();
      });
  }

  get errorMessage(): string {
    return this.petsError || this.recordsError;
  }

  trackById(_index: number, item: { id: string }): string {
    return item.id;
  }

  get selectedPet(): Pet | undefined {
    return this.pets.find(pet => pet.id === this.selectedPetId);
  }

  invalid(field: string): boolean {
    const control = this.form.get(field);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  loadRecords(): void {
    this.requestedPet = null;
    this.records = [];
    this.recordsError = '';
    this.recordsRefresh.next();
  }

  saveRecord(): void {
    if (this.saving) return;
    if (this.form.invalid || !this.selectedPetId) {
      this.form.markAllAsTouched();
      this.feedback.showError('Revisa los campos de la atención antes de guardarla.');
      return;
    }
    const value = { ...this.form.getRawValue(), petId: this.selectedPetId } as MedicalRecordFormValue;
    const petName = this.selectedPet?.name ?? 'la mascota';
    this.saving = true;
    this.recordsApi.create(value).subscribe({
      next: () => {
        this.feedback.complete('Atención guardada', `La atención de ${petName} se agregó al historial.`);
        this.saving = false;
        this.form.reset({ date: this.today, reason: '', diagnosis: '', treatment: '', veterinarian: this.auth.isVet ? this.auth.currentUser?.fullName ?? '' : '' });
        this.recordsRefresh.next();
      },
      error: (error: ApiError) => { this.feedback.showError(error.message); this.saving = false; }
    });
  }

  async removeRecord(record: MedicalRecord): Promise<void> {
    if (this.deleting || !await this.feedback.confirm({
      title: '¿Eliminar registro?',
      message: 'La atención se eliminará del historial médico. Esta acción no se puede deshacer.',
      label: 'Eliminar registro',
      destructive: true
    })) return;

    this.deleting = true;
    this.recordsApi.remove(record.id).subscribe({
      next: () => {
        this.records = this.records.filter(item => item.id !== record.id);
        this.feedback.complete('Registro eliminado', 'El registro se eliminó del historial médico.');
        this.deleting = false;
        this.recordsRefresh.next();
      },
      error: (error: ApiError) => {
        this.feedback.showError(error.message);
        this.deleting = false;
      }
    });
  }

  private selectRequestedPet(): void {
    const petId = this.requestedPet;
    if (!petId || !this.pets.some(pet => pet.id === petId)) return;
    this.requestedPet = null;
    if (this.selectedPetId === petId) {
      this.recordsRefresh.next();
    } else {
      this.selectedPetId = petId;
      this.loadRecords();
    }
  }
}
