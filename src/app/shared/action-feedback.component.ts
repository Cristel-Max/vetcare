import { Component, ElementRef, ViewChild, effect } from '@angular/core';
import { ActionFeedbackService } from '../services/action-feedback.service';

@Component({
  selector: 'vc-action-feedback',
  standalone: true,
  template: `
    <div class="notice-region" role="alert">
      @if (feedback.error(); as message) {
        <div class="notice notice-error">
          <span class="notice-icon" aria-hidden="true">!</span>
          <p>{{ message }}</p>
          <button type="button" class="icon-button" aria-label="Cerrar aviso" (click)="feedback.dismissError()">×</button>
        </div>
      }
    </div>

    <dialog #confirmDialog role="alertdialog" class="confirm-dialog" aria-labelledby="action-title"
            aria-describedby="action-message" (cancel)="$event.preventDefault(); feedback.answer(false)">
      <h2 id="action-title">{{ feedback.confirmation()?.title }}</h2>
      <p id="action-message">{{ feedback.confirmation()?.message }}</p>
      <div class="confirm-actions">
        <button type="button" class="btn btn-light" autofocus (click)="feedback.answer(false)">Volver</button>
        <button type="button" class="btn btn-primary-soft" [class.destructive]="feedback.confirmation()?.destructive"
                (click)="feedback.answer(true)">{{ feedback.confirmation()?.label }}</button>
      </div>
    </dialog>

    <dialog #resultDialog class="confirm-dialog result-dialog" aria-labelledby="result-title"
            aria-describedby="result-message" (keydown.escape)="$event.stopPropagation()"
            (cancel)="$event.preventDefault(); feedback.acknowledge()">
      <div class="result-icon" aria-hidden="true">✓</div>
      <h2 id="result-title">{{ feedback.completion()?.title }}</h2>
      <p id="result-message">{{ feedback.completion()?.message }}</p>
      <button type="button" class="btn btn-primary-soft result-button" autofocus
              (click)="feedback.acknowledge()">Aceptar</button>
    </dialog>
  `,
  styleUrls: ['./action-feedback.component.css']
})
export class ActionFeedbackComponent {
  @ViewChild('confirmDialog', { static: true }) private confirmDialog!: ElementRef<HTMLDialogElement>;
  @ViewChild('resultDialog', { static: true }) private resultDialog!: ElementRef<HTMLDialogElement>;

  constructor(readonly feedback: ActionFeedbackService) {
    effect(() => {
      const confirmation = this.feedback.confirmation();
      const completion = this.feedback.completion();
      this.syncDialog(this.confirmDialog.nativeElement, !!confirmation);
      this.syncDialog(this.resultDialog.nativeElement, !!completion && !confirmation);
    });
  }

  private syncDialog(dialog: HTMLDialogElement, visible: boolean): void {
    if (visible && !dialog.open) dialog.showModal();
    if (!visible && dialog.open) dialog.close();
  }
}
