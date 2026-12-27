import { Routes } from '@angular/router';
import { ConsolePage } from '@presentation/console/console-page';

export const routes: Routes = [
  {
    path: '',
    component: ConsolePage,
  },
  {
    path: '**',
    redirectTo: '',
  },
];
