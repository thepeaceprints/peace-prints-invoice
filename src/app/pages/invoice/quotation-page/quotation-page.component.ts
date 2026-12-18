import { CommonModule } from '@angular/common';
import { AfterViewChecked, Component, ElementRef, Input, ViewChild, ViewEncapsulation } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { InvoiceWorkspaceApi } from '../invoice.models';

@Component({
  selector: 'app-quotation-page',
  standalone: true,
  imports: [CommonModule, IonicModule],
  templateUrl: './quotation-page.component.html',
  styleUrl: './quotation-page.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class QuotationPageComponent implements AfterViewChecked {
  @Input({ required: true }) workspace!: InvoiceWorkspaceApi;
  @ViewChild('quotationPaper') private quotationPaperRef?: ElementRef<HTMLElement>;

  ngAfterViewChecked(): void {
    if (this.quotationPaperRef) {
      this.workspace.quotationPaper = this.quotationPaperRef;
    }
  }
}
