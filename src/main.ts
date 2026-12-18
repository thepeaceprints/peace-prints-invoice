import { enableProdMode, importProvidersFrom } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideHttpClient } from '@angular/common/http';
import { IonicModule } from '@ionic/angular';
import { inject as injectAnalytics } from '@vercel/analytics';
import { AppComponent } from './app/app.component';

// Initialize Vercel Web Analytics
if (typeof window !== 'undefined') {
  injectAnalytics();
}

bootstrapApplication(AppComponent, {
  providers: [
    provideAnimations(),
    provideHttpClient(),
    importProvidersFrom(IonicModule.forRoot({ mode: 'md' }))
  ]
}).catch((error: unknown) => console.error(error));
