import { displayPhone, emailField, matchingPasswords, nameField, newPassword, phoneField } from '../../utils/form-validation';
import { Component, inject } from '@angular/core';
import { ActionFeedbackService } from '../../services/action-feedback.service';
import { FormBuilder, Validators } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { ApiError } from '../../services/api-error';

@Component({
  selector: 'vc-profile',
  template: `
  <section class="page-title-row">
    <div>
      <div class="eyebrow">MI CUENTA</div>
      <h1>Configurar mi perfil</h1>
      <p class="muted">Actualiza tus datos de contacto y tu contraseña.</p>
    </div>
  </section>
  <div class="account-layout">
    <section class="content-card account-summary">
      <span class="account-avatar">{{ initials }}</span>
      <strong>{{ auth.currentUser?.fullName }}</strong>
      <span class="account-role">{{ auth.currentUser?.role }}</span>
      <small>{{ auth.currentUser?.email }}</small>
      <small *ngIf="auth.currentUser?.phone">{{ auth.currentUser?.phone }}</small>
    </section>
    <div class="account-forms">
      <section class="content-card account-card">
        <h2>Datos personales</h2>
        <div class="alert alert-danger py-2" *ngIf="profileError" role="alert">{{ profileError }}</div>
        <form [formGroup]="profileForm" (ngSubmit)="saveProfile()" novalidate>
          <div class="form-grid">
            <div class="field full-field">
              <label for="profileName">Nombre completo *</label>
              <input id="profileName" maxlength="100" required class="form-control" formControlName="fullName" autocomplete="name">
              <small class="field-error" *ngIf="profileInvalid('fullName')">Usa de 3 a 100 caracteres con letras, espacios, puntos, guiones o apóstrofos.</small>
            </div>
            <div class="field">
              <label for="profileEmail">Correo electrónico *</label>
              <input id="profileEmail" maxlength="254" required class="form-control" type="email" formControlName="email" autocomplete="email">
              <small class="field-error" *ngIf="profileInvalid('email')">Ingresa un correo válido, como nombre&#64;ejemplo.com.</small>
            </div>
            <div class="field">
              <label for="profilePhone">Teléfono {{ auth.isClient ? '*' : '' }}</label>
              <input id="profilePhone" type="tel" inputmode="numeric" pattern="[0-9]{9}" class="form-control" formControlName="phone" autocomplete="tel" placeholder="987654321">
              <small class="field-error" *ngIf="profileInvalid('phone')">Ingresa exactamente 9 dígitos, sin espacios ni prefijo.</small>
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-light" (click)="resetProfile()" [disabled]="profileForm.pristine">Descartar cambios</button>
            <button type="submit" class="btn btn-primary-soft" [disabled]="busy">{{ busy ? 'Guardando…' : 'Guardar cambios' }}</button>
          </div>
        </form>
      </section>
      <section class="content-card account-card">
        <h2>Cambiar contraseña</h2>
        <div class="alert alert-danger py-2" *ngIf="passwordError" role="alert">{{ passwordError }}</div>
        <form [formGroup]="passwordForm" (ngSubmit)="savePassword()" novalidate>
          <div class="form-grid">
            <div class="field full-field">
              <label for="currentPassword">Contraseña actual *</label>
              <input id="currentPassword" required class="form-control" type="password" formControlName="currentPassword" autocomplete="current-password">
              <small class="field-error" *ngIf="passwordInvalid('currentPassword')">Escribe tu contraseña actual.</small>
            </div>
            <div class="field">
              <label for="newPassword">Nueva contraseña *</label>
              <input id="newPassword" required class="form-control" type="password" formControlName="newPassword" autocomplete="new-password" placeholder="Mínimo 8 caracteres">
              <small class="field-error" *ngIf="passwordInvalid('newPassword')">Usa al menos 8 caracteres. El máximo depende de los símbolos que elijas.</small>
            </div>
            <div class="field">
              <label for="confirmNewPassword">Confirmar nueva contraseña *</label>
              <input id="confirmNewPassword" required class="form-control" type="password" formControlName="confirmPassword" autocomplete="new-password">
              <small class="field-error" *ngIf="passwordInvalid('confirmPassword')">Confirma la nueva contraseña.</small>
            <small class="field-error" *ngIf="passwordForm.hasError('mismatch') && (passwordForm.controls.confirmPassword.dirty || passwordForm.controls.confirmPassword.touched)">Las contraseñas deben coincidir.</small>
            </div>
          </div>
          <div class="modal-actions">
            <button type="submit" class="btn btn-primary-soft" [disabled]="busy">{{ busy ? 'Actualizando…' : 'Actualizar contraseña' }}</button>
          </div>
        </form>
      </section>
    </div>
  </div>`
})
export class ProfileComponent {
  private readonly feedback = inject(ActionFeedbackService);
  profileError = '';
  passwordError = '';
  busy = false;
  readonly profileForm = this.fb.nonNullable.group({
    fullName: [this.auth.currentUser?.fullName ?? '', nameField()],
    email: [this.auth.currentUser?.email ?? '', emailField],
    phone: [displayPhone(this.auth.currentUser?.phone ?? ''), phoneField(this.auth.isClient)]
  });
  readonly passwordForm = this.fb.nonNullable.group({
    currentPassword: ['', Validators.required],
    newPassword: ['', newPassword(true)],
    confirmPassword: ['', Validators.required]
  }, { validators: matchingPasswords('newPassword', 'confirmPassword') });

  constructor(private readonly fb: FormBuilder, readonly auth: AuthService) {}

  get initials(): string {
    return (this.auth.currentUser?.fullName ?? 'VC').split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? '').join('');
  }

  profileInvalid(field: string): boolean {
    const control = this.profileForm.get(field);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  passwordInvalid(field: string): boolean {
    const control = this.passwordForm.get(field);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  resetProfile(): void {
    const user = this.auth.currentUser;
    this.profileForm.reset({ fullName: user?.fullName ?? '', email: user?.email ?? '', phone: displayPhone(user?.phone ?? '') });
    this.profileError = '';
  }

  saveProfile(): void {
    if (this.busy) return;
    this.profileError = '';
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      this.profileError = 'Revisa los campos indicados antes de guardar.';
      return;
    }
    this.busy = true;
    this.auth.updateProfile(this.profileForm.getRawValue()).subscribe({
      next: user => {
        this.profileForm.reset({ fullName: user.fullName, email: user.email, phone: user.phone });
        this.feedback.complete('Perfil actualizado', 'Tu perfil se actualizó correctamente.');
        this.busy = false;
      },
      error: (error: ApiError) => { this.profileError = error.message; this.busy = false; }
    });
  }

  savePassword(): void {
    if (this.busy) return;
    this.passwordError = '';
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      this.passwordError = 'Revisa los campos indicados antes de guardar.';
      return;
    }
    const { currentPassword, newPassword } = this.passwordForm.getRawValue();
    this.busy = true;
    this.auth.changePassword(currentPassword, newPassword).subscribe({
      next: () => {
        this.passwordForm.reset({ currentPassword: '', newPassword: '', confirmPassword: '' });
        this.feedback.complete('Contraseña actualizada', 'Tu contraseña se actualizó correctamente.');
        this.busy = false;
      },
      error: (error: ApiError) => { this.passwordError = error.message; this.busy = false; }
    });
  }
}
