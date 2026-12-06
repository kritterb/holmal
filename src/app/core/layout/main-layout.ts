import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TabBar } from './tab-bar';

/** Frame for the main pages: the page itself plus the tab bar at the bottom. */
@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, TabBar],
  template: `
    <router-outlet />
    <app-tab-bar />
  `,
})
export class MainLayout {}
