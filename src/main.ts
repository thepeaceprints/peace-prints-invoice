import { APP_INITIALIZER, enableProdMode, importProvidersFrom, isDevMode } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideHttpClient } from '@angular/common/http';
import { IonicModule } from '@ionic/angular';
import { injectSpeedInsights } from '@vercel/speed-insights';
import { AppComponent } from './app/app.component';

bootstrapApplication(AppComponent, {
  providers: [
    provideAnimations(),
    provideHttpClient(),
    importProvidersFrom(IonicModule.forRoot({ mode: 'md' })),
    {
      provide: APP_INITIALIZER,
      useFactory: () => {
        return () => {
          injectSpeedInsights({
            framework: 'angular',
            debug: isDevMode()
          });
        };
      },
      multi: true
    }
  ]
}).catch((error: unknown) => console.error(error));
