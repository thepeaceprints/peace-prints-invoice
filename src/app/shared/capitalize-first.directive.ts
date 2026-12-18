import { Directive, DestroyRef, OnInit, inject } from '@angular/core';
import { NgControl } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Directive({
  selector: '[appCapitalizeFirst]',
  standalone: true
})
export class CapitalizeFirstDirective implements OnInit {
  private readonly ngControl = inject(NgControl, { self: true, optional: true });
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    const control = this.ngControl?.control;
    control?.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value: unknown) => {
        if (typeof value !== 'string' || value.length === 0) return;
        const capitalized = value.charAt(0).toLocaleUpperCase() + value.slice(1);
        if (capitalized !== value) {
          control.setValue(capitalized, { emitEvent: false });
        }
      });
  }
}
