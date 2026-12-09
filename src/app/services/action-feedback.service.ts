import { Injectable, computed, signal } from '@angular/core';

interface Completion {
  title: string;
  message: string;
}

interface Confirmation {
  title: string;
  message: string;
  label: string;
  destructive?: boolean;
}

@Injectable({ providedIn: 'root' })
export class ActionFeedbackService {
  private readonly currentError = signal('');
  private readonly currentConfirmation = signal<Confirmation | null>(null);
  private readonly completions = signal<Completion[]>([]);
  private resolveConfirmation?: (accepted: boolean) => void;

  readonly error = this.currentError.asReadonly();
  readonly confirmation = this.currentConfirmation.asReadonly();
  readonly completion = computed(() => this.completions().at(0) ?? null);

  complete(title: string, message: string): void {
    this.dismissError();
    this.completions.update(items => [...items, { title, message }]);
  }

  acknowledge(): void {
    this.completions.update(items => items.slice(1));
  }

  showError(message: string): void {
    this.currentError.set(message);
  }

  dismissError(): void {
    this.currentError.set('');
  }

  confirm(confirmation: Confirmation): Promise<boolean> {
    if (this.resolveConfirmation) return Promise.resolve(false);

    return new Promise(resolve => {
      this.resolveConfirmation = resolve;
      this.currentConfirmation.set(confirmation);
    });
  }

  answer(accepted: boolean): void {
    const resolve = this.resolveConfirmation;
    this.resolveConfirmation = undefined;
    this.currentConfirmation.set(null);
    resolve?.(accepted);
  }
}
