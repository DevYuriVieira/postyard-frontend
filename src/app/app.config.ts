import { provideHttpClient, withFetch } from '@angular/common/http';
import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { DispatchGatewayPort, DispatchStreamPort } from '@application/ports/dispatch-gateway.port';
import { DispatchHttpAdapter } from '@infrastructure/http/dispatch-http.adapter';
import { DispatchSseAdapter } from '@infrastructure/sse/dispatch-sse.adapter';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withFetch()),
    { provide: DispatchGatewayPort, useExisting: DispatchHttpAdapter },
    { provide: DispatchStreamPort, useExisting: DispatchSseAdapter },
  ],
};
