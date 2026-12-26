import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('@presentation/console/console-page').then((module) => module.ConsolePage),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
