import { CommonModule } from '@angular/common';
import { Component, DestroyRef, Input, OnInit, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { catchError, debounceTime, distinctUntilChanged, map, of, startWith, switchMap, tap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { InvoiceWorkspaceApi } from '../invoice.models';
import { CapitalizeFirstDirective } from '../../../shared/capitalize-first.directive';
import { IndiaPostOffice, IndiaPostPincodeService } from '../../../shared/india-post-pincode.service';

@Component({
  selector: 'app-invoice-create-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, IonicModule, CapitalizeFirstDirective],
  templateUrl: './invoice-create-page.component.html'
})
export class InvoiceCreatePageComponent implements OnInit {
  @Input({ required: true }) workspace!: InvoiceWorkspaceApi;
  private readonly destroyRef = inject(DestroyRef);
  private readonly pincodeService = inject(IndiaPostPincodeService);
  postOffices: IndiaPostOffice[] = [];
  selectedPostOffice: IndiaPostOffice | null = null;
  isPincodeLookupLoading = false;
  pincodeLookupMessage = '';
  private appliedLocalitySuffix = '';

  ngOnInit(): void {
    const pincodeControl = this.workspace.invoiceForm.controls.pincode;
    pincodeControl.valueChanges
      .pipe(
        startWith(pincodeControl.value),
        debounceTime(350),
        distinctUntilChanged(),
        tap((pincode) => {
          this.clearAppliedLocality();
          this.postOffices = [];
          this.selectedPostOffice = null;
          this.pincodeLookupMessage = '';
          this.isPincodeLookupLoading = /^\d{6}$/.test(pincode.trim());
        }),
        switchMap((pincode) => {
          const normalizedPincode = pincode.trim();
          if (!/^\d{6}$/.test(normalizedPincode)) return of(null);
          return this.pincodeService.lookup(normalizedPincode).pipe(
            map((offices) => ({ offices, failed: false })),
            catchError(() => of({ offices: [], failed: true }))
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((result) => {
        this.isPincodeLookupLoading = false;
        if (!result) return;
        if (result.failed) {
          this.pincodeLookupMessage = 'PIN code lookup failed. You can enter the address manually.';
          return;
        }
        if (result.offices.length === 0) {
          this.pincodeLookupMessage = 'No post offices found for this PIN code.';
          return;
        }

        this.postOffices = result.offices;
        const firstOffice = result.offices[0];
        this.workspace.invoiceForm.controls.city.setValue(firstOffice.District);
        this.workspace.invoiceForm.controls.state.setValue(firstOffice.State);
        if (result.offices.length === 1) {
          this.selectPostOffice(firstOffice);
        } else {
          this.appendAddressSuffix(firstOffice.Country);
        }
      });
  }

  selectPostOffice(office: IndiaPostOffice | null): void {
    if (!office) return;
    this.selectedPostOffice = office;
    this.workspace.invoiceForm.controls.city.setValue(office.District);
    this.workspace.invoiceForm.controls.state.setValue(office.State);
    this.clearAppliedLocality();
    const suffix = `${office.Name}, ${office.Country}`;
    this.appendAddressSuffix(suffix);
  }

  private appendAddressSuffix(suffix: string): void {
    const address = this.workspace.invoiceForm.controls.address.value.trimEnd();
    const lines = address ? address.split('\n') : [];
    const country = suffix.includes(', ') ? suffix.slice(suffix.lastIndexOf(', ') + 2) : '';

    while (lines[lines.length - 1] === suffix || (country && lines[lines.length - 1] === country)) {
      lines.pop();
    }
    const normalizedAddress = lines.join('\n').trimEnd();
    this.appliedLocalitySuffix = suffix;
    this.workspace.invoiceForm.controls.address.setValue(normalizedAddress ? `${normalizedAddress}\n${suffix}` : suffix);
  }

  private clearAppliedLocality(): void {
    if (!this.appliedLocalitySuffix) return;
    const addressControl = this.workspace.invoiceForm.controls.address;
    const address = addressControl.value;
    const suffix = `\n${this.appliedLocalitySuffix}`;
    if (address.endsWith(suffix)) {
      addressControl.setValue(address.slice(0, -suffix.length));
    } else if (address === this.appliedLocalitySuffix) {
      addressControl.setValue('');
    }
    this.appliedLocalitySuffix = '';
  }
}
