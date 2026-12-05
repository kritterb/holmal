import { Component } from '@angular/core';

/** Placeholder logo until the real one exists. */
@Component({
  selector: 'app-logo',
  template: `
    <div
      class="grid size-16 place-items-center rounded-2xl bg-surface text-4xl font-extrabold text-accent"
      aria-hidden="true"
    >
      h
    </div>
    <p class="mt-3 text-2xl font-bold tracking-tight">holmal</p>
  `,
  host: { class: 'flex flex-col items-center' },
})
export class AppLogo {}
